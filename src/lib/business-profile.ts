import { type AttributeEvidence, type BusinessType, type ProductContext, type WebsiteEvidence } from "./discovery";
import { containsPhrase } from "./product-context";

export const BUSINESS_TYPES: BusinessType[] = ["SaaS product", "Consumer application", "Developer tool", "Marketplace", "Directory", "Community", "Media/publication", "Agency/service business", "E-commerce store", "Portfolio/showcase platform", "Educational platform", "Other"];

type Rule = { type: BusinessType; label: string; category: string; industry: string | null; purpose: string; pattern: RegExp; priority: number };
const rules: Rule[] = [
  { type: "Portfolio/showcase platform", label: "Website awards and design showcase platform", category: "Web design awards and design inspiration", industry: "Web design and digital creativity", purpose: "Recognize, showcase and promote outstanding website design and digital experiences.", pattern: /(?:website|web\s*design|digital\s*design)\s+awards?|awards?\b.{0,160}(?:recogniz|promot).{0,120}(?:design|developers)|showcase\s+platform.{0,100}(?:websites|digital design)/i, priority: 130 },
  { type: "Marketplace", label: "Marketplace", category: "Online marketplace", industry: null, purpose: "Connect buyers and sellers to discover and transact with one another.", pattern: /\bmarketplace\b|\bbuy and sell\b|\bconnect(?:s|ing)? (?:buyers|travelers|customers).{0,50}(?:sellers|hosts|providers)/i, priority: 120 },
  { type: "Directory", label: "Directory", category: "Business and resource discovery", industry: null, purpose: "Help people find and compare listed businesses, professionals or resources.", pattern: /\bdirectory (?:of|for)\b|\b(?:curated|searchable|comprehensive) directory\b|\b(?:curated|growing) collection\b.{0,90}\b(?:apps|tools|resources)\b|\bfind and compare.{0,60}(?:companies|tools|agencies|professionals)/i, priority: 118 },
  { type: "Community", label: "Community", category: "Online community and discussion", industry: null, purpose: "Bring members together to exchange knowledge and participate in discussions.", pattern: /\b(?:community|forum) (?:for|of)\b|\bdiscussion forum\b/i, priority: 110 },
  { type: "Developer tool", label: "Developer tool", category: "Software development tools", industry: "Software development", purpose: "Help developers build, deploy or operate software.", pattern: /\b(?:postgres|postgresql|sdk|command.line tool|developer tool(?:s|ing)?|backend platform|database platform|development platform)\b/i, priority: 108 },
  { type: "Agency/service business", label: "Agency and professional services", category: "Professional services", industry: null, purpose: "Provide professional services to clients.", pattern: /\b(?:we are|we.re|our|digital|creative|design|marketing)\s+(?:a\s+|an\s+)?(?:[\w-]+\s+){0,2}(?:agency|consultancy|consulting firm|studio)\b|\b(?:we provide|our services include|we offer).{0,100}(?:services|consulting|strategy|design and development)/i, priority: 105 },
  { type: "Educational platform", label: "Educational platform", category: "Online education and training", industry: "Education", purpose: "Help learners develop skills through courses, lessons and training.", pattern: /\b(?:learning platform|educational platform|online courses|online school|training platform|learn.{0,30}with our courses)\b/i, priority: 113 },
  { type: "Media/publication", label: "Media and publication", category: "News and editorial publication", industry: "Media", purpose: "Publish editorial information, news and stories for readers.", pattern: /\b(?:independent publication|online magazine|news publication|newsroom|we publish|journalism|editorial publication)\b/i, priority: 100 },
  { type: "SaaS product", label: "SaaS product", category: "Cloud software", industry: "Software", purpose: "Provide software to help customers perform a recurring task.", pattern: /\b(?:saas (?:product|platform|software|for)|software as a service|cloud software|subscription software|software platform|project management software|ecommerce platform|e-commerce platform)\b/i, priority: 114 },
  { type: "E-commerce store", label: "E-commerce store", category: "Online retail", industry: "Retail", purpose: "Sell products directly to online customers.", pattern: /\b(?:online (?:store|shop)|shop our|we sell|our store|buy our|handcrafted.{0,40}shop|retailer)\b/i, priority: 112 },
  { type: "Consumer application", label: "Consumer application", category: "Consumer software", industry: "Software", purpose: "Help individuals carry out a personal task using an application.", pattern: /\b(?:mobile app|ios app|android app|app for|personal app|ai notetaker|ai assistant|meeting assistant)\b/i, priority: 88 },
  { type: "Portfolio/showcase platform", label: "Portfolio and showcase", category: "Creative portfolio and showcase", industry: "Creative services", purpose: "Showcase creative work and professional experience.", pattern: /\b(?:my portfolio|portfolio of|showcase platform|creative showcase|i am a.{0,40}(?:designer|photographer|artist))\b/i, priority: 80 },
];

export function evidenceWords(text: string) {
  const stop = new Set("a an the and or of to for in on with our your their we are is by from that this it its into as platform website business product main primary services service software online".split(" "));
  return [...new Set(text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").map(word => {
    if (/^(apps?|applications?|utilities|utility)$/.test(word)) return "app";
    if (/^(macos|mac|osx)$/.test(word)) return "mac";
    if (/^(?:discover(?:y|ing|ed|s)?|find(?:ing|s)?)$/.test(word)) return "discovery";
    if (/^(designers?|designs?|designing)$/.test(word)) return "design";
    if (/^developers?$/.test(word)) return "developer";
    if (/^(agencies|agency)$/.test(word)) return "agency";
    if (/^(submi\w*)$/.test(word)) return "submit";
    if (/^(recogniz\w*|recognis\w*)$/.test(word)) return "recognize";
    if (/^(inspir\w*)$/.test(word)) return "inspiration";
    if (/^(transcri\w*)$/.test(word)) return "transcription";
    if (/^(notes?|notetakers?)$/.test(word)) return "note";
    if (/^(summaries|summari\w*|summary)$/.test(word)) return "summary";
    if (/^integrat\w*$/.test(word)) return "integration";
    if (/^automat\w*$/.test(word)) return "automation";
    return word.length > 4 ? word.replace(/s$/, "") : word;
  }).filter(word => word.length > 2 && !stop.has(word)))];
}

export function supportsClaim(value: string, evidence: WebsiteEvidence) {
  const words = evidenceWords(value);
  const source = new Set(evidenceWords(evidence.text));
  if (!words.length) return false;
  if (/\bAI\b/.test(value) && /\b(?:no|without)\s+AI\b/i.test(evidence.text)) return false;
  return words.filter(word => source.has(word)).length >= Math.min(2, words.length);
}

export function primaryEvidence(product: ProductContext): WebsiteEvidence[] {
  const all = product.sourceBlocks || product.evidence;
  return all.filter(item => item.scope !== "secondary").map((item, index) => ({ ...item, id: item.id || `evidence-${index + 1}`, scope: "primary" as const, weight: item.weight ?? 85 }));
}

export function businessTypeSupported(type: BusinessType, sources: WebsiteEvidence[]) {
  return type === "Other" ? sources.some(source => source.text.length > 60) : rules.some(rule => rule.type === type && sources.some(source => rule.pattern.test(source.text)));
}

function citation(value: string, source: WebsiteEvidence, confidence = .85): AttributeEvidence {
  return { value, sourceUrl: source.url, supportingText: source.text, confidence: Math.min(confidence, (source.weight ?? 85) / 100), evidenceId: source.id || "source" };
}

const capabilities: { value: string; pattern: RegExp; types?: BusinessType[]; context?: RegExp }[] = [
  { value: "Website submissions", pattern: /\bsubmit\w*\b.{0,60}\b(?:websites?|sites?|designs?|work|projects?)\b/i, types: ["Portfolio/showcase platform", "Directory"] },
  { value: "Design awards", pattern: /\bawards?\b/i, types: ["Portfolio/showcase platform"], context: /\b(?:web|digital|design|website)\b/i },
  { value: "Website inspiration", pattern: /\binspir\w*\b/i, types: ["Portfolio/showcase platform"], context: /\b(?:web|design|digital|professional)\b/i },
  { value: "Designer and agency discovery", pattern: /\bdirectory\b|\bfind.{0,50}(?:designers|agencies|professionals)/i, types: ["Portfolio/showcase platform", "Directory"] },
  { value: "Community participation", pattern: /\bcommunity\b|\bconnect.{0,100}share\b|\b(?:voting|critiques|participat\w*)\b/i, types: ["Portfolio/showcase platform", "Community"] },
  { value: "Business listings", pattern: /\b(?:listings|directory of|list your business|listed businesses)\b/i, types: ["Directory", "Marketplace"] },
  { value: "Search and discovery", pattern: /\b(?:browse|search|discover|find and compare)\b/i, types: ["Directory", "Marketplace"] },
  { value: "Buyer and seller connections", pattern: /\b(?:buyers|sellers|hosts|providers)\b/i, types: ["Marketplace"] },
  { value: "Online product shopping", pattern: /\b(?:shop|store|buy|sell|shopping)\b/i, types: ["E-commerce store"] },
  { value: "Courses and training", pattern: /\b(?:courses|lessons|training)\b/i, types: ["Educational platform"] },
  { value: "Editorial content", pattern: /\b(?:publish|articles|editorial|journalism|news)\b/i, types: ["Media/publication"] },
  { value: "Design services", pattern: /\bdesign\b/i, types: ["Agency/service business"] },
  { value: "Development services", pattern: /\b(?:development|develop\w*|engineering)\b/i, types: ["Agency/service business"] },
  { value: "Consulting and strategy", pattern: /\b(?:consulting|consultancy|strategy)\b/i, types: ["Agency/service business"] },
];

export function classifyBusiness(product: ProductContext, sourceBlocks = product.sourceBlocks || product.evidence, secondaryNames = product.secondaryNames || []): ProductContext {
  const base = { ...product, sourceBlocks, secondaryNames };
  const primary = primaryEvidence(base).sort((a, b) => (b.weight || 0) - (a.weight || 0));
  const descriptions = primary.filter(source => source.text.length > 30);
  const matches = rules.map(rule => ({ rule, source: descriptions.find(source => rule.pattern.test(source.text)) })).filter(item => item.source)
    .sort((a, b) => b.rule.priority - a.rule.priority);
  const match = matches[0];
  const fields: Record<string, AttributeEvidence[]> = {};
  const add = (field: string, value: string, source: WebsiteEvidence | undefined, confidence = .85) => { if (source && value) (fields[field] ||= []).push(citation(value, source, confidence)); };
  const domain = product.domain;
  const stem = domain.replace(/^www\./, "").split(".").slice(0, -1).join(" ").replace(/\s+/g, "").toLowerCase();
  const identity = product.aliases.find(name => stem.includes(name.toLowerCase().replace(/\W/g, ""))) || product.name;
  const identitySource = primary.find(source => containsPhrase(source.text, identity)) || primary[0];
  const namedSecondary = secondaryNames.some(name => containsPhrase(name, identity)) && !primary.some(source => containsPhrase(source.text, identity));
  const name = namedSecondary ? domain.split(".")[0] : identity;
  add("name", name, identitySource || { id: "submitted-url", text: `Submitted website: ${domain}`, url: `https://${domain}/`, weight: 60 }, identitySource ? .98 : .6);
  add("websiteUrl", `https://${domain}/`, { id: "submitted-url", text: `Submitted website: ${domain}`, url: `https://${domain}/`, weight: 100 }, 1);
  const type = match?.rule.type || null;
  let category = match?.rule.category || null;
  let industry = match?.rule.industry || null;
  const source = match?.source;
  const ambiguous = matches.some(item => item.rule.type !== type && match && match.rule.priority - item.rule.priority < 15);
  const confidence = source ? Math.min(ambiguous ? .7 : .94, (source.weight || 85) / 100) : .35;
  const primaryText = primary.map(item => item.text).join(" ");
  if (type === "Developer tool" && /\bpostgres|backend platform/i.test(primaryText)) category = "Backend development platform";
  if ((type === "SaaS product" || type === "Consumer application") && /\bmeeting|notetaker/i.test(primaryText)) { category = "Meeting assistant"; industry = "Productivity"; }
  if (type === "SaaS product" && /\bproject management\b/i.test(primaryText)) category = "Project management software";
  if (type === "Agency/service business" && /\b(?:web design|digital design|design and development)\b/i.test(primaryText)) { category = "Digital design and development services"; industry = "Web design and digital creativity"; }
  add("businessType", type || "", source, confidence); add("category", category || "", source, Math.min(.92, confidence)); add("industry", industry || "", source, Math.min(.9, confidence));
  add("businessTypeLabel", match?.rule.label || "", source, .94);
  add("purpose", match?.rule.purpose || "", source, .88);
  const descriptionSource = descriptions.find(item => ["metadata", "about", "hero"].includes(item.kind || "")) || descriptions[0];
  const description = descriptionSource?.text || "";
  add("description", description, descriptionSource, .96);
  const featureValues: string[] = [];
  for (const feature of product.features) {
    if (type && !["SaaS product", "Consumer application", "Developer tool"].includes(type)) continue;
    const support = primary.find(item => supportsClaim(feature, item));
    if (support && !secondaryNames.some(name => containsPhrase(feature, name) && !containsPhrase(primaryText, name))) {
      featureValues.push(feature); add("features", feature, support);
    }
  }
  for (const capability of capabilities) {
    if (capability.types && (!type || !capability.types.includes(type))) continue;
    if (capability.context && !capability.context.test(primaryText)) continue;
    const support = primary.find(item => capability.pattern.test(item.text)) || (type && source ? sourceBlocks.find(item => item.kind === "functional-action" && capability.pattern.test(item.text)) : undefined);
    if (support) { featureValues.push(capability.value); add("features", capability.value, support, support.scope === "secondary" ? .65 : .88); }
  }
  const audiences: string[] = [];
  const audiencePatterns: [RegExp, string][] = [[/\bweb designers?|\bdesigners?\b/i, "Web designers"], [/\bdevelopers?\b/i, "Developers"], [/\b(?:creative |web |digital )?agencies\b/i, "Creative agencies"], [/\bsales teams\b/i, "Sales teams"], [/\bstudents?|learners?\b/i, "Learners"], [/\bbuyers\b/i, "Buyers"], [/\bsellers\b/i, "Sellers"]];
  for (const [pattern, value] of audiencePatterns) {
    const support = primary.find(item => pattern.test(item.text));
    if (support) { audiences.push(value); add("audiences", value, support, .85); }
  }
  for (const value of product.audiences) {
    const support = primary.find(item => supportsClaim(value, item) && /\b(?:for|help|serve|developers|designers|teams|agencies)\b/i.test(item.text));
    if (support && !audiences.some(item => item.toLowerCase() === value.toLowerCase())) { audiences.push(value); add("audiences", value, support, .8); }
  }
  const problems = primary.filter(item => /\b(?:struggl\w*|problem|pain|difficult|manual|forget\w*|frustrat\w*|expensive|workaround)\b/i.test(item.text)).slice(0, 4).map(item => { add("problems", item.text, item, .75); return item.text; });
  if (fields.problems) fields.painPoints = fields.problems.map(proof => ({ ...proof }));
  const competitors: string[] = [];
  for (const item of primary) for (const competitor of item.text.matchAll(/\b(?:alternative to|switch(?:ing)? from|compared (?:with|to)|versus)\s+([A-Z][\w-]*(?:\s+[A-Z][\w-]*)?)/g)) {
    competitors.push(competitor[1]); add("competitors", competitor[1], item, .8);
  }
  const features = [...new Set(featureValues)].slice(0, 10);
  const terminology = [...new Set([...features, ...(category ? [category] : []), ...(industry ? [industry] : [])])];
  for (const value of terminology) {
    const support = fields.features?.find(item => item.value === value) || fields.category?.[0] || fields.industry?.[0];
    if (support) (fields.terminology ||= []).push({ ...support, value });
  }
  const useCases = features.slice(0, 5);
  for (const value of useCases) { const support = fields.features?.find(item => item.value === value); if (support) (fields.useCases ||= []).push({ ...support, value }); }
  const subreddits = [...new Set(primary.flatMap(item => [...item.text.matchAll(/\br\/([a-zA-Z0-9_]{2,21})\b/g)].map(value => value[1])))].slice(0, 3);
  return {
    ...base, name, aliases: [...new Set([name, ...product.aliases.filter(alias => !secondaryNames.some(term => containsPhrase(alias, term) && !containsPhrase(primaryText, term)))])],
    description, businessType: type, businessTypeLabel: match?.rule.label || null, category, industry, purpose: match?.rule.purpose || null,
    features, audiences: audiences.slice(0, 6), problems, painPoints: problems, useCases, competitors: [...new Set(competitors)], terminology, subreddits,
    evidence: primary.slice(0, 18), fieldEvidence: fields, classificationConfidence: confidence,
    validation: { status: descriptionSource ? "validated" : "insufficient", issues: ambiguous ? ["Multiple business models are supported; classification confidence is reduced."] : source ? [] : ["Business type, category and purpose could not be established from primary business information."], aiReviewed: false }, analysisMode: "basic",
  };
}

export function businessQueryAllowed(product: ProductContext, query: string): boolean {
  if (!product.validation) return true; // Existing internal fixtures/legacy callers are classified by the planner first.
  if (/\b(?:latest|nominees|navigation|menu|click here|learn more)\b/i.test(query)) return false;
  const primary = primaryEvidence(product).map(item => item.text).join(" ");
  if (product.secondaryNames?.some(name => name.length > 2 && containsPhrase(query, name) && !containsPhrase(primary, name))) return false;
  const direct = product.aliases.some(name => containsPhrase(query, name)) || (product.domains || [product.domain]).some(domain => containsPhrase(query, domain));
  if (product.validation.status === "insufficient") return direct;
  const inferred = product.audienceDiscovery;
  const known = new Set(evidenceWords([product.category, product.industry, product.purpose, product.description, primary, ...product.features, ...product.audiences, ...(product.problems || []), ...(product.useCases || []), ...(product.competitors || []), ...(inferred?.audiences || []), ...(inferred?.goals || []), ...(inferred?.problems || []), ...(inferred?.frustrations || []), ...(inferred?.buyingDecisions || []), ...(inferred?.adjacentInterests || []), ...(inferred?.ecosystem || []), ...(inferred?.activities || []), ...(inferred?.recommendations || [])].filter(Boolean).join(" ")));
  const words = evidenceWords(query).filter(word => !["alternative", "review", "problem", "workflow", "recommendation", "pricing", "comparison"].includes(word));
  const matches = words.filter(word => known.has(word));
  const unknownProper = query.split(/\s+/).filter((word, index) => (index > 0 || /[a-z][A-Z]|^[A-Z]{2,}$/.test(word)) && /^[A-Z][\p{L}\p{N}-]{2,}$/u.test(word) && !/^(how|what|where|which|why|can|anyone|best|find|looking|recommend|essential|reviews|alternatives|pricing|problems|scam)$/i.test(word)).some(word => {
    const significant = evidenceWords(word)[0];
    return significant && !product.aliases.some(alias => containsPhrase(alias, word)) && !known.has(significant) && !(product.competitors || []).some(name => containsPhrase(name, word));
  });
  if (unknownProper) return false;
  if (direct) {
    const identityWords = new Set(evidenceWords([...product.aliases, ...(product.domains || [product.domain])].join(" ")));
    const extra = words.filter(word => !identityWords.has(word) && !["scam", "vs"].includes(word));
    return !extra.length || extra.some(word => known.has(word));
  }
  return matches.length >= Math.min(2, words.length) && matches.length > 0;
}

export function validateQueryPlan<T extends { text: string }>(product: ProductContext, queries: T[]): T[] {
  const seen = new Set<string>();
  return queries.filter(query => {
    const words = query.text.toLowerCase().split(/\s+/);
    const key = [...words].sort().join(" ");
    if (seen.has(key) || words.length > 6 || words.some((word, index) => index > 0 && word === words[index - 1]) || !businessQueryAllowed(product, query.text)) return false;
    seen.add(key); return true;
  });
}
