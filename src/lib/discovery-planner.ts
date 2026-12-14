import "server-only";

import { type AudienceDiscovery, type DiscoveryQuery, type ProductContext, record, type QueryCategory } from "./discovery";
import { localJson } from "./discovery-ai";
import { containsPhrase, aiProductSummary } from "./product-context";
import { classifyBusiness, businessQueryAllowed, evidenceWords } from "./business-profile";
import { understandBusiness } from "./business-understanding";
import { discoveryLog } from "./discovery-config";
import { compactSearchQuery } from "./discovery-expansion";

export const QUERY_PLAN_VERSION = 6;
export const QUERY_TARGETS = { category: 3, recommendation: 3, discovery: 3, "use-case": 3, community: 2, competitor: 2, brand: 2 } as const;
const categories = Object.keys(QUERY_TARGETS) as (keyof typeof QUERY_TARGETS)[];
const noise = new Set("best good great useful beautiful new top recommend recommended recommendations recommendation the a an for and or with of in on how what where which can do i you your is are looking".split(" "));
const domains = (product: ProductContext) => product.domains || [product.domain];

export function mentionsBusiness(product: ProductContext, text: string) {
  return [product.name, ...product.aliases, ...domains(product)].some(name => name.length > 1 && containsPhrase(text, name));
}

function cleanQuery(value: unknown, product: ProductContext) {
  if (typeof value !== "string" || /https?:|site:|www\./i.test(value) || domains(product).some(domain => value.toLowerCase().includes(domain.toLowerCase()))) return "";
  if (/\b(?:19|20)\d{2}\b/.test(value)) return "";
  if (/^(?:guides? to\b|read (?:the )?blog\b|latest\b|featured\b|nominees\b|submit an app$)/i.test(value.trim())) return "";
  let text = value.replace(/[^\p{L}\p{N} .+#&'-]/gu, " ").replace(/\s+/g, " ").trim();
  if (!/\breddit\b/i.test([product.description, product.purpose, ...product.features].join(" "))) text = text.replace(/\breddit\b/gi, "").replace(/\s+/g, " ").trim();
  if (!mentionsBusiness(product, text)) text = compactSearchQuery(text);
  if (text.length < 3 || text.length > 70 || text.split(" ").length > 7 || /\bOR\b|^(?:guides? to (?:the )?(?:best|top)\b|read (?:the )?blog\b|latest\b|featured\b|nominees\b|submit an app$)/i.test(text)) return "";
  const words = text.toLowerCase().split(" ");
  if (new Set(words).size !== words.length || /\s(?:and|or|of|for|with|to)$/i.test(text)) return "";
  return text;
}

function queryKey(query: DiscoveryQuery) {
  return evidenceWords(query.text).filter(word => !noise.has(word)).sort().join(" ");
}

function inferCategory(product: ProductContext, text: string): QueryCategory {
  if (mentionsBusiness(product, text)) return "brand";
  if (/\b(alternatives?|comparisons?|versus|vs|replacement|switch)\b/i.test(text)) return "competitor";
  if (/\b(recommend\w*|favourite|favorite|essential|best|worth|paid|buy|pricing)\b/i.test(text)) return "recommendation";
  if (/\b(discover\w*|finding|hidden|lesser.known|finds)\b/i.test(text)) return "discovery";
  if (/\b(showcase|built|building|sharing|launch|experiences|community)\b/i.test(text)) return "community";
  if (/\b(workflow|problem|manual|lost|forget\w*|difficult|slow|errors?|struggl\w*)\b/i.test(text)) return "use-case";
  return "category";
}

function candidate(product: ProductContext, input: unknown, source: DiscoveryQuery["source"]): DiscoveryQuery | null {
  const item = record(input); const text = cleanQuery(item.text, product);
  if (!text || !businessQueryAllowed(product, text)) return null;
  let category = String(item.category) as QueryCategory;
  if (mentionsBusiness(product, text)) category = "brand";
  else if (category === "brand" || !categories.includes(category as keyof typeof QUERY_TARGETS)) category = inferCategory(product, text);
  if (category === "brand" && source !== "user" && ![product.name, ...product.aliases].some(name => [name, `${name} review`, `${name} reviews`, `${name} discussions`, `${name} experiences`].some(allowed => allowed.toLowerCase() === text.toLowerCase()))) return null;
  if (category === "competitor" && !/\b(alternatives?|comparisons?|versus|vs|replacement|switch|independent)\b/i.test(text)) return null;
  return { text, category, priority: typeof item.priority === "number" ? Math.max(1, Math.min(100, item.priority)) : source === "ai" ? 90 : 70,
    reason: typeof item.reason === "string" ? item.reason.slice(0, 180) : typeof item.why === "string" ? item.why.slice(0, 180) : "Explore an audience need related to the validated business profile.", source };
}

function balance(inputs: DiscoveryQuery[]) {
  const plan: DiscoveryQuery[] = []; const seen = new Set<string>();
  const score = (query: DiscoveryQuery) => (query.source === "user" ? 200 : query.source === "ai" ? 100 : 0) + query.priority;
  const sorted = [...inputs].sort((a, b) => score(b) - score(a));
  for (const category of categories) for (const query of sorted.filter(query => query.category === category)) {
    if (plan.filter(item => item.category === category).length >= QUERY_TARGETS[category]) break;
    const key = queryKey(query);
    if (!key || seen.has(key)) continue;
    seen.add(key); plan.push(query);
  }
  return plan;
}

function basicAudience(product: ProductContext): AudienceDiscovery {
  return { offering: product.purpose || product.description || product.category || product.name,
    audiences: product.audiences, goals: product.useCases || product.features, problems: product.problems || [],
    frustrations: product.painPoints || [], alternatives: product.competitors || [], recommendations: product.features,
    buyingDecisions: [], adjacentInterests: product.terminology || [], ecosystem: [product.category, product.industry].filter((value): value is string => Boolean(value)),
    activities: product.useCases || product.features, conversationTypes: ["Category discussions", "Recommendations", "Shared experiences", "Product discovery"], inferred: true };
}

function readAudience(product: ProductContext, value: unknown): AudienceDiscovery {
  const input = record(value); const fallback = basicAudience(product);
  const known = new Set(evidenceWords(JSON.stringify(aiProductSummary({ ...product, audienceDiscovery: undefined }))));
  const related = (text: string) => !/\b(?:19|20)\d{2}\b/.test(text) && !product.secondaryNames?.some(name => containsPhrase(text, name) && !product.evidence.some(source => containsPhrase(source.text, name))) && evidenceWords(text).some(word => known.has(word));
  const list = (key: keyof AudienceDiscovery) => Array.isArray(input[key]) ? (input[key] as unknown[]).filter((item): item is string => typeof item === "string" && item.length <= 180 && related(item)).slice(0, 5) : [];
  return { ...fallback, ...Object.fromEntries(["audiences", "goals", "problems", "frustrations", "alternatives", "recommendations", "buyingDecisions", "adjacentInterests", "ecosystem", "activities", "conversationTypes"].map(key => {
    const values = list(key as keyof AudienceDiscovery); return [key, values.length ? values : fallback[key as keyof AudienceDiscovery]];
  })) } as AudienceDiscovery;
}

export function basicProfile(product: ProductContext): ProductContext { return classifyBusiness(product); }
export async function understandProduct(product: ProductContext): Promise<ProductContext> { return understandBusiness(product); }

export function basicQueryPlan(product: ProductContext, edits: string[] = []): DiscoveryQuery[] {
  product = product.validation ? product : classifyBusiness(product);
  const plan: DiscoveryQuery[] = [];
  const add = (text: unknown, category: QueryCategory, reason: string, priority = 70, source: DiscoveryQuery["source"] = "basic") => {
    const query = candidate(product, { text, category, reason, priority }, source); if (query) plan.push(query);
  };
  add(product.name, "brand", "Direct mentions of the business.", 95);
  add(`${product.name} reviews`, "brand", "Reviews and experiences with the business.", 90);
  edits.forEach(text => add(text, inferCategory(product, text), "Visitor-supplied search direction, subject to the same balance and quality limits.", 100, "user"));
  const insights = product.audienceDiscovery || basicAudience(product);
  [...(insights.activities || []), ...insights.goals, ...insights.problems].forEach(text => add(text, "use-case", "An activity or workflow relevant to this audience; no complaint or purchase required.", 85));
  insights.recommendations.forEach(text => add(text, "recommendation", "Products and resources this audience may recommend or share.", 90));
  const audienceSubjects = insights.recommendations.map(text => {
    const cleaned = text.replace(/^(?:best|top|recommend\w*|essential|useful)\s+/i, "");
    const prefix = cleaned.split(/\s+(?:for|worth|that|to)\s+/i)[0];
    return evidenceWords(prefix).length >= 2 ? prefix : cleaned;
  });
  const subjects = [...new Set([...audienceSubjects, product.category, ...(product.terminology || []), ...product.features, ...(product.useCases || [])].filter((value): value is string => Boolean(value)))].filter(text => text.split(/\s+/).length <= 5 && evidenceWords(text).length >= 2 && !/^(?:ga\b|beta\b|guides? to|latest|featured|submit|app submission$)/i.test(text));
  subjects.forEach((subject, index) => {
    const priority = 85 - index;
    add(`${subject} discussions`, "category", "Find conversations about this audience's category.", priority);
    add(subject, "category", "Explore the relevant solution category.", priority - 10);
    add(`${subject} recommendations`, "recommendation", "Find recommendations without assuming buying intent.", priority);
    add(`favourite ${subject}`, "recommendation", "Find people sharing the tools and resources they enjoy.", priority - 1);
    add(`discover ${subject}`, "discovery", "Find interesting products and resources being discovered.", priority);
    add(`lesser known ${subject}`, "discovery", "Find people sharing less familiar resources.", priority - 1);
    add(`${subject} workflow`, "use-case", "Find everyday activities and workflows in this ecosystem.", priority - 2);
    add(`${subject} showcase`, "community", "Find relevant projects and products people have built.", priority);
    add(`${subject} experiences`, "community", "Find audience members sharing their experiences.", priority - 1);
    add(`${subject} alternatives`, "competitor", "Discover replacement and comparison discussions without inventing competitors.", priority);
  });
  (product.competitors || []).forEach(name => add(`${name} alternatives`, "competitor", "An alternative explicitly identified in website evidence.", 95));
  return balance(plan);
}

export async function generateQueryPlan(product: ProductContext, edits: string[] = [], options: { budgetMs?: number; refresh?: boolean } = {}): Promise<DiscoveryQuery[]> {
  if (!product.validation) Object.assign(product, classifyBusiness(product));
  if (product.queryPlanVersion === QUERY_PLAN_VERSION && product.queryPlan?.length && !options.refresh) {
    const edited = edits.flatMap(text => { const query = candidate(product, { text, category: inferCategory(product, text), priority: 100, reason: "Visitor-supplied search direction." }, "user"); return query ? [query] : []; });
    const saved = product.queryPlan.flatMap(input => { const query = candidate(product, input, input.source || "basic"); return query ? [query] : []; });
    return balance([...edited, ...saved]);
  }
  const schema = { type: "object", properties: {
    audience: { type: "object", properties: Object.fromEntries(["audiences", "goals", "adjacentInterests", "ecosystem", "activities", "conversationTypes", "recommendations"].map(key => [key, { type: "array", items: { type: "string" }, maxItems: 3 }])) },
    queries: { type: "object", properties: Object.fromEntries(categories.map(category => [category, { type: "array", maxItems: QUERY_TARGETS[category], items: { type: "object", properties: { text: { type: "string", maxLength: 70 }, why: { type: "string", maxLength: 80 } }, required: ["text", "why"] } }])), required: categories },
  }, required: ["audience", "queries"] };
  const summary = aiProductSummary(product);
  const business = { name: product.name, category: product.category, industry: product.industry, purpose: product.purpose, description: product.description,
    primaryWebsiteEvidence: summary.evidence, offeredCapabilities: product.features, mentionedPeople: product.audiences,
    note: "Include visitors, enthusiasts, professionals and relevant contributors in the ecosystem. Directory contributors may also discuss and showcase relevant products. Previous search hypotheses are excluded; infer from the offering and primary evidence." };
  const result = await localJson("Plan AUDIENCE CONVERSATION DISCOVERY: where does this business naturally belong and contribute usefully? First infer its audience ecosystem: offering, audiences, adjacent interests, ecosystem, activities, and conversation types. For directories include people discovering/sharing products AND relevant makers showcasing their work. Listed products are ecosystem context, not the directory's own capabilities. Do not require complaints, purchase intent, alternatives or brand mentions. Infer audience hypotheses from primary website evidence, never treat them as researched facts. Then return 15-20 diverse, compact Reddit keyword searches grouped by the seven schema categories: category discussions, recommendation/favourite tools, discovery/interesting finds, use-case/workflows, community/showcases/experiences, competitor/comparisons, brand. Targets are upper guides, never pad unsupported topics. Only brand queries may name the submitted business. Do not invent competitor brands, dates, URL variants or navigation headings. Use natural 2-5 word searches: Monid AND-matches meaningful words, not a long product description. Seek different activities and interests, not adjective swaps or the same keyword suffixes. Include neutral sharing and showcases, not just people asking for help. Each audience list: 1-2 short phrases. Each why: at most 8 words. Return the requested JSON object.", { objective: "audience-conversations", business, balance: QUERY_TARGETS, knownCompetitors: product.competitors || [] }, schema, undefined, options.budgetMs ?? 15000, { task: "audience_discovery_queries" });
  product.audienceDiscovery = readAudience(product, result?.audience);
  const grouped = record(result?.queries);
  const inputs = Array.isArray(result?.queries) ? result.queries : categories.flatMap(category => Array.isArray(grouped[category]) ? (grouped[category] as unknown[]).map(item => ({ ...record(item), category })) : []);
  const proposed = inputs.flatMap(input => { const query = candidate(product, input, "ai"); return query ? [query] : []; });
  const plan = balance([...proposed, ...basicQueryPlan(product, edits)]);
  product.discoveryMode = "audience-conversations"; product.queryPlanVersion = QUERY_PLAN_VERSION; product.queryPlanMode = proposed.length ? "ai" : "basic"; product.queryPlan = plan;
  discoveryLog("query_plan_validated", { mode: product.queryPlanMode, proposed: inputs.length, accepted: plan.length, brand: plan.filter(query => query.category === "brand").length, categories: new Set(plan.map(query => query.category)).size });
  return plan;
}
