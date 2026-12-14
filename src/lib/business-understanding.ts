import "server-only";

import { type AttributeEvidence, type BusinessType, type ProductContext, record } from "./discovery";
import { localJson, type AiDiagnostic } from "./discovery-ai";
import { aiSettings } from "./discovery-ai-config";
import { BUSINESS_TYPES, businessTypeSupported, classifyBusiness, evidenceWords, primaryEvidence, supportsClaim } from "./business-profile";
import { containsPhrase } from "./product-context";
import { discoveryLog } from "./discovery-config";

const scalarFields = ["name", "businessType", "industry", "category", "description", "purpose"];
const arrayFields = ["audiences", "features", "problems", "useCases", "competitors", "terminology", "painPoints"];
const claimSchema = {
  type: "object", properties: { value: { type: "string" }, evidenceIds: { type: "array", items: { type: "string" }, minItems: 1 }, confidence: { type: "number", minimum: 0, maximum: 1 } },
  required: ["value", "evidenceIds", "confidence"], additionalProperties: false,
};
const profileSchema = {
  type: "object", properties: Object.fromEntries([
    ...scalarFields.map(field => [field, { anyOf: [field === "businessType" ? { ...claimSchema, properties: { ...claimSchema.properties, value: { type: "string", enum: BUSINESS_TYPES } } } : claimSchema, { type: "null" }] }]),
    ...arrayFields.map(field => [field, { type: "array", items: claimSchema, maxItems: 6 }]),
  ]), required: [...scalarFields, ...arrayFields], additionalProperties: false,
};

export function validateBusinessProposal(base: ProductContext, proposal: unknown) {
  const candidate = record(proposal);
  const primary = primaryEvidence(base);
  const byId = new Map(primary.map(source => [source.id!, source]));
  const issues: string[] = [];
  const fields = structuredClone(base.fieldEvidence || {}) as Record<string, AttributeEvidence[]>;
  const accepted: Record<string, string | string[] | null> = {};
  const validate = (field: string, input: unknown): AttributeEvidence[] => {
    if (input === null || input === undefined) return [];
    const claim = record(input);
    if (typeof claim.value !== "string" || !claim.value.trim() || !Array.isArray(claim.evidenceIds) || typeof claim.confidence !== "number" || claim.confidence < .5) { issues.push(`Unsupported ${field} claim.`); return []; }
    const value = claim.value.trim().slice(0, field === "description" || field === "purpose" ? 900 : 180);
    const sources = claim.evidenceIds.flatMap(id => typeof id === "string" && byId.has(id) ? [byId.get(id)!] : []);
    if (!sources.length) { issues.push(`${field} did not cite primary business information.`); return []; }
    if (base.secondaryNames?.some(name => name.length > 2 && containsPhrase(value, name) && !primary.some(source => containsPhrase(source.text, name)))) { issues.push(`${field} contains displayed third-party content.`); return []; }
    if (field === "name" && !base.aliases.some(alias => alias.toLowerCase() === value.toLowerCase())) { issues.push("Proposed name does not identify the submitted business."); return []; }
    if (field === "businessType") {
      const ownDescription = !base.businessType && sources.some(source => (source.weight || 0) >= 85 && source.text.length >= 45);
      if (!BUSINESS_TYPES.includes(value as BusinessType) || (value !== base.businessType && !businessTypeSupported(value as BusinessType, sources) && !ownDescription) || (base.businessType && base.classificationConfidence! >= .8 && value !== base.businessType)) { issues.push("Business type conflicts with the primary business description."); return []; }
    } else if (!["name"].includes(field) && !sources.some(source => supportsClaim(value, source)) && !(fields[field] || []).some(proof => proof.value.toLowerCase() === value.toLowerCase())) {
      issues.push(`${field} has no supporting business evidence.`); return [];
    }
    if (field === "competitors" && !sources.some(source => /alternative|compared|versus|switch/i.test(source.text) && containsPhrase(source.text, value))) { issues.push("Competitor was not established as an alternative."); return []; }
    if (field === "features" && base.businessType && !["SaaS product", "Consumer application", "Developer tool"].includes(base.businessType)) {
      const offered = new Set(evidenceWords([...base.features, base.purpose || ""].join(" ")));
      if (!evidenceWords(value).some(word => offered.has(word)) && !sources.some(source => /\b(?:we offer|we provide|users can|you can|our services include)\b/i.test(source.text))) { issues.push("Claim describes displayed content, not an offered capability."); return []; }
    }
    return sources.map(source => ({ value, sourceUrl: source.url, supportingText: source.text, evidenceId: source.id!, confidence: Math.min(.98, Math.max(0, claim.confidence as number), (source.weight || 85) / 100) }));
  };
  for (const field of scalarFields) {
    const proof = validate(field, candidate[field]);
    if (proof.length) { fields[field] = proof; accepted[field] = proof[0].value; }
  }
  for (const field of arrayFields) {
    if (!Array.isArray(candidate[field])) continue;
    const proof = (candidate[field] as unknown[]).slice(0, 10).flatMap(input => validate(field, input));
    if (proof.length) { fields[field] = proof; accepted[field] = [...new Set(proof.map(item => item.value))]; }
  }
  const profile = { ...base, ...accepted, fieldEvidence: fields } as ProductContext;
  if (accepted.businessType) profile.businessTypeLabel = accepted.businessType === base.businessType ? base.businessTypeLabel : String(accepted.businessType);
  const confidence = fields.businessType?.[0]?.confidence ?? base.classificationConfidence ?? .35;
  profile.classificationConfidence = confidence;
  // No category can be smuggled in as a proper name with an unrelated citation.
  if (profile.category && evidenceWords(profile.category).length === 1 && !primary.some(source => containsPhrase(source.text, profile.category!))) { profile.category = null; delete fields.category; issues.push("Uncorroborated category removed."); }
  return { profile, issues, accepted: Object.keys(accepted).length };
}

export async function understandBusiness(product: ProductContext): Promise<ProductContext> {
  const baseline = classifyBusiness(product);
  const settings = aiSettings();
  let diagnostic: AiDiagnostic | undefined;
  const seen = new Set<string>();
  const primary = primaryEvidence(baseline).sort((a, b) => (b.weight || 0) - (a.weight || 0)).filter(source => {
    const key = source.text.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0, 24).map(({ id, url, kind, text }) => ({ id, url, kind, text: text.slice(0, 900) }));
  const annotate = (profile: ProductContext, state: "active" | "unavailable" | "repaired", reason: string): ProductContext => ({
    ...profile, aiUnderstanding: { state, provider: diagnostic?.provider || settings.provider, model: diagnostic?.model || settings.model, reason, code: diagnostic?.code },
  });
  const input = {
    submittedWebsite: baseline.domain, identity: baseline.name, allowedBusinessTypes: BUSINESS_TYPES, primaryBusinessInformation: primary,
    conservativeProfile: { businessType: baseline.businessType, category: baseline.category, purpose: baseline.purpose, features: baseline.features, audiences: baseline.audiences },
    secondaryContext: (baseline.sourceBlocks || []).filter(source => source.scope === "secondary").slice(0, 8).map(({ id, kind, text }) => ({ id, kind, text: text.slice(0, 240) })),
    warning: "Secondary content is displayed content, not the identity, category or functionality of the business operating this URL.",
  };
  const result = await localJson("Classify the BUSINESS BEHIND the submitted URL before extracting attributes. It may be software, a marketplace, directory, community, media publication, agency, shop, portfolio/showcase or education platform. Identify only its own purpose and offerings. Every value must cite supplied primary evidence IDs and confidence 0–1. For unknown scalar fields return null; for unknown arrays return []. Never treat featured websites, customer names, nominees, portfolio projects, listings or navigation labels as the business/category/features. Names of integrations are not competitors. Use one of allowedBusinessTypes for businessType. Keep values concise, use at most six items per array and at most two evidence IDs per claim. Return the specified evidence-backed profile.", input, profileSchema, undefined, 12000, { task: "website_understanding", onStatus: value => { diagnostic = value; } });
  if (!result) return annotate(baseline, "unavailable", diagnostic?.message || "AI website analysis was unavailable. The profile uses evidence-based basic extraction.");
  const first = validateBusinessProposal(baseline, result);
  const checks = ["categoryDescribesBusiness", "nameIdentifiesBusiness", "featuresAreOffered", "audienceSupported", "problemsSupported", "noDisplayedContentContamination"];
  const reviewSchema = {
    type: "object", properties: {
      checks: { type: "object", properties: Object.fromEntries(checks.map(check => [check, { type: "boolean" }])), required: checks, additionalProperties: false },
      correctedProfile: { anyOf: [profileSchema, { type: "null" }] },
    }, required: ["checks", "correctedProfile"], additionalProperties: false,
  };
  const review = await localJson("Independently review the proposed classification. Answer all six checks: does the category describe THIS business; does the name identify its operator; are features actually offered rather than displayed items; is the audience evidenced; are problems tied to its purpose; is it free of unrelated listing/navigation/customer/nominee names? If any check fails or validation issues are supplied, re-analyze using only primary business information and provide correctedProfile with primary evidence citations. Otherwise correctedProfile may be null.", { ...input, proposal: result, validationIssues: first.issues }, reviewSchema, undefined, 8000, { task: "website_review", onStatus: value => { diagnostic = value; } });
  const decisions = record(review?.checks);
  let chosen = first;
  const reviewed = checks.every(check => decisions[check] === true);
  if (!reviewed || first.issues.length) {
    if (review?.correctedProfile) chosen = validateBusinessProposal(baseline, review.correctedProfile);
    else return annotate({ ...baseline, validation: { status: "repaired", issues: first.issues.length ? first.issues : ["AI self-review was unavailable or inconsistent; evidence-backed classification retained."], aiReviewed: Boolean(review) } }, "repaired", "AI analysis did not pass the independent review. The profile retains supported website facts.");
  }
  if (!chosen.accepted) return annotate({ ...baseline, validation: { status: "repaired", issues: chosen.issues, aiReviewed: Boolean(review) } }, "repaired", "Unsupported AI attributes were rejected. The profile retains evidence-backed website facts.");
  // Each unsupported attribute has already been removed by validateBusinessProposal.
  // Preserve the supported AI fields instead of discarding the entire reviewed profile.
  const repaired = Boolean(first.issues.length || chosen.issues.length || !reviewed);
  discoveryLog("website_profile_validated", { provider: settings.provider, model: settings.model, acceptedFields: chosen.accepted, rejectedClaims: chosen.issues.length, repaired });
  return annotate({ ...chosen.profile, analysisMode: settings.provider === "cloudflare" ? "cloudflare-ai" : "local-ai", validation: { status: repaired ? "repaired" : "validated", issues: chosen.issues, aiReviewed: true } }, "active", `${settings.provider === "cloudflare" ? "Cloudflare AI" : "Local AI"} analyzed the website and completed an independent review.${repaired ? " Unsupported suggestions were removed during evidence validation." : " Source evidence supports the extracted facts."}`);
}
