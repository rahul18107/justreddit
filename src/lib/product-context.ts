import { normalizeTopics, type ProductContext, type RedditPost } from "./discovery";

export function aiProductSummary(product: ProductContext) {
  const short = (values: string[] = []) => values.slice(0, 10).map(value => value.slice(0, 220));
  return {
    name: product.name, domain: product.domain, aliases: short(product.aliases), discoveryMode: "audience-conversations",
    businessType: product.businessType, category: product.category, industry: product.industry,
    description: product.description?.slice(0, 900), purpose: product.purpose,
    features: short(product.features), audiences: short(product.audiences), problems: short(product.problems),
    useCases: short(product.useCases), competitors: short(product.competitors), terminology: short(product.terminology), painPoints: short(product.painPoints),
    audienceDiscovery: product.audienceDiscovery,
    evidence: product.evidence.filter(source => source.scope !== "secondary").slice(0, 6).map(source => ({ text: source.text.slice(0, 400), url: source.url })),
  };
}

type Evidence = { text: string; url: string };
const ignored = new Set("a about across after all also an and any are as at be been before best better book both build built business but by can capture captures click company connect connected contact cookies create customers demo designed discover do does each easy enable enables every everything faster find first for free from get getting give gives great grow has have help helps here home how if in into is it its join just know learn let lets like log login make makes many modern more most much my new next no not now of on one only or other our out over own page please powered pricing privacy product products read really request save saves search searching seamless see service services sign simple since so software solution solutions start started still such support take takes team teams than that the their them there these they thing things think this those through time to today together too tool tools transform trusted try turn turns up us use used useful users using very want was way we welcome well were what when where which while who why will with without work working works world would you your".split(" "));

function normalized(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/\bwww\./g, "").replace(/[’']s\b/g, "").replace(/[’']/g, "").replace(/\.(?=\s|$)/g, " ").replace(/[^\p{L}\p{N}+#.]+/gu, " ").trim().replace(/\s+/g, " ");
}

export function containsPhrase(text: string, phrase: string): boolean {
  const haystack = ` ${normalized(text)} `;
  return haystack.includes(` ${normalized(phrase)} `);
}

function unique(values: string[]) {
  const seen = new Set<string>();
  return values.filter(value => {
    const key = normalized(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function domainStem(domain: string) {
  const parts = domain.replace(/^www\./, "").split(".");
  const suffix = parts.slice(-2).join(".");
  return parts.at(-(["co.uk", "com.au", "co.in", "co.nz", "com.br"].includes(suffix) ? 3 : 2)) ?? parts[0];
}

export function buildProductContext(input: {
  name: string; url: string; description: string; headings: string[]; evidence: Evidence[];
  structuredNames: string[]; structuredFeatures: string[];
}): ProductContext {
  const domain = new URL(input.url).hostname.replace(/^www\./, "");
  const stem = domainStem(domain);
  const name = input.name.split(/\s[|–—]\s|:\s/)[0].trim();
  // Identity comes from site metadata and product schema, never from third-party integrations.
  const names = unique([name, ...input.structuredNames]).filter(item => item.length >= 2 && item.length <= 60 && item.split(/\s+/).length <= 5 &&
    !["home", "welcome", "official website", "website", "index"].includes(normalized(item)));
  const shortName = names.find(item => normalized(item).replace(/\s/g, "") === normalized(stem)) ??
    names.find(item => normalized(item.split(" ")[0]) === normalized(stem))?.split(" ")[0] ?? (names[0] || stem);
  const variants = names.flatMap(item => {
    const withoutAi = item.replace(/\bAI\s+/gi, "").trim();
    const aiName = item.match(/^(.+?\s+AI)\b/i)?.[1];
    return [withoutAi, aiName ?? ""];
  });
  const aliases = unique([shortName, ...names, ...variants]).filter(alias => alias.length >= 2);
  const evidenceKeys = new Set<string>();
  const evidence = input.evidence.filter(item => {
    const key = item.url + ":" + normalized(item.text);
    if (item.text.length < 15 || evidenceKeys.has(key)) return false;
    evidenceKeys.add(key); return true;
  }).slice(0, 100);
  const text = `${input.description} ${input.headings.join(". ")} ${evidence.map(item => item.text).join(". ")}`;
  const lower = normalized(text);
  const grounded: string[] = [];
  const add = (condition: boolean, phrase: string) => { if (condition) grounded.push(phrase); };
  add(/\b(notetakers?|note taking|meeting notes)\b/.test(lower) || (/\bmeetings?\b/.test(lower) && /\bnotes\b/.test(lower)), /\bai\b/.test(lower) ? "AI meeting notes" : "meeting notes");
  add(/\btranscri\w*/.test(lower) && /\bcalls?\b/.test(lower), "call transcription");
  add(/\bcrm\b/.test(lower) && /\b(updates?|automat\w*)\b/.test(lower), "CRM updates");
  add(/\bcrm\b/.test(lower) && /\b(integrat\w*|sync\w*)\b/.test(lower), "CRM integration");
  add(/\b(salesforce|hubspot)\b/.test(lower) && /\b(integrat\w*|sync\w*|updates?)\b/.test(lower), /\bhubspot\b/.test(lower) ? "HubSpot integration" : "Salesforce integration");
  add(/\b(postgres|postgresql)\b/.test(lower), "Postgres database");
  add(/\bauthentication\b/.test(lower) && /\b(users?|logins?|sign in)\b/.test(lower), "user authentication");
  add(/\bvector\b/.test(lower) && /\bembeddings?\b/.test(lower), "vector embeddings");
  add(/\bvector\b/.test(lower) && /\bsearch\b/.test(lower), "vector search");
  add(/\b(file storage|object storage|storage buckets?)\b/.test(lower), "file storage");
  add(/\b(realtime|real time)\b/.test(lower) && /\bdatabase\b/.test(lower), "realtime database");
  add(/\bedge functions?\b/.test(lower), "edge functions");
  add(/\bdata apis?\b/.test(lower), "data APIs");
  add(/\brow level security\b/.test(lower), "row level security");
  add(/\b(project management|issue tracking)\b/.test(lower), /\bissue tracking\b/.test(lower) ? "issue tracking" : "project management");
  add(/\b(email marketing|email campaigns)\b/.test(lower), "email marketing");
  add(/\b(password manager|manage passwords)\b/.test(lower), "password manager");
  add(/\b(knowledge management|knowledge base)\b/.test(lower), "knowledge management");
  add(/\b(web analytics|website analytics)\b/.test(lower), "web analytics");
  add(/\b(video editing|video editor)\b/.test(lower), "video editing");
  add(/\b(customer support|help desk|helpdesk)\b/.test(lower), "customer support");
  const features: string[] = [];
  for (const phrase of unique([...grounded, ...input.structuredFeatures])) {
    if (!features.some(existing => containsPhrase(existing, phrase) || containsPhrase(phrase, existing))) features.push(phrase);
    if (features.length >= 8) break;
  }
  const audiences = unique([...text.matchAll(/\b(?:for|built for|designed for)\s+((?:[\w-]+\s+){0,2}(?:teams|developers|creators|designers|founders|businesses|agencies|recruiters|marketers|students|salespeople))\b/gi)]
    .map(match => match[1].trim())).filter(audience => !["teams", "businesses", "people"].includes(audience.toLowerCase())).slice(0, 4);
  const sourceUrls = [...new Set(evidence.map(item => item.url))];
  const selectedEvidence = sourceUrls.flatMap(url => evidence.filter(item => item.url === url).slice(0, 3)).slice(0, 12);
  return { name: shortName, domain, domains: [domain], aliases, description: input.description, features, audiences, evidence: selectedEvidence };
}

export function productQueries(product: ProductContext, value?: unknown): string[] {
  const brand = product.aliases[0] ?? product.name;
  const useful = product.features.filter(feature => featureTokens(feature).length >= 2);
  const specific = useful.find(feature => !broadFeatures.has(normalized(feature).replace(/^ai /, "")));
  const core = useful[0];
  const join = (parts: string[]) => {
    const seen = new Set<string>();
    return parts.flatMap(part => part.split(/\s+/)).filter(word => {
      const key = canonical(word);
      if (seen.has(key) || /^(ai|integration|updates?|automated|automatic)$/i.test(word)) return false;
      seen.add(key); return true;
    }).slice(0, 5).join(" ");
  };
  const extra = product.features.find(feature => featureTokens(feature).some(word => core && !featureTokens(core).includes(word)));
  const primary = specific || (core && extra ? join([core, extra]) : "");
  const integration = product.features.find(feature => /\bintegration\b/i.test(feature) && !/^crm\b/i.test(feature));
  const secondary = integration && core ? join([integration, core]) : product.audiences[0] && primary ? product.validation ? `${brand} ${primary}` : join([product.audiences[0], primary]) : useful.find(feature => feature !== primary && !broadFeatures.has(normalized(feature).replace(/^ai /, "")));
  const qualifiedName = product.aliases.find(alias => normalized(alias) === `${normalized(brand)} ai`) || product.aliases.find(alias => alias !== brand && containsPhrase(alias, brand) && alias.split(/\s+/).length <= 3);
  const identity = commonNames.has(normalized(brand)) ? qualifiedName || (primary ? `${brand} ${primary}`.split(/\s+/).slice(0, 5).join(" ") : product.domain) : brand;
  const defaults = unique([identity, primary || product.domain, secondary || product.domain]);
  const selected = value === undefined ? defaults : normalizeTopics(value);
  return unique(selected.map(topic => {
    const anchored = (product.domains ?? [product.domain]).some(domain => containsPhrase(topic, domain)) || product.aliases.some(alias => containsPhrase(topic, alias));
    if (anchored) return topic.split(/\s+/).slice(0, 5).join(" ");
    // Broad edits get a capability from the actual website, rather than a category-only search.
    if (featureTokens(topic).length < 2 || broadFeatures.has(normalized(topic))) return primary ? join([topic, primary]) : `${brand} ${topic}`.split(/\s+/).slice(0, 5).join(" ");
    return topic;
  })).slice(0, 3);
}

const broadFeatures = new Set(["meeting notes", "sales calls", "customer support", "customer service", "project management", "social media", "email marketing", "lead generation", "action items", "open source", "crm updates", "crm integration"]);

function canonical(word: string) {
  return normalized(word).replace(/^(meetings?|calls?)$/, "meeting").replace(/^(notes?|notetakers?)$/, "note")
    .replace(/^(transcrib\w*|transcription|transcripts?)$/, "transcrib").replace(/^(summari\w*|summaries|summary)$/, "summary")
    .replace(/^(integrat\w*)$/, "integration").replace(/^(automat\w*)$/, "automation");
}

function featureTokens(text: string) {
  return [...new Set(normalized(text).split(" ").filter(word => word.length > 2 && !ignored.has(word) && !["ai", "app", "integration", "updates", "update", "automatic", "automated", "automation"].includes(word)).map(canonical))];
}

export function matchProductPost(post: RedditPost, product: ProductContext): RedditPost | null {
  const title = post.title;
  const content = `${title} ${post.text ?? ""}`;
  const domain = (product.domains ?? [product.domain]).find(domain => containsPhrase(content, domain));
  const alias = product.aliases.find(name => containsPhrase(content, name));
  const tokens = new Set(normalized(content).split(" ").map(canonical));
  const featureMatches = product.features.filter(feature => {
    const words = featureTokens(feature);
    return words.length >= 2 && words.every(word => tokens.has(word));
  });
  const needsContext = alias && ((alias.split(/\s+/).length === 1 && alias.length <= 6) || commonNames.has(normalized(alias)) || ignored.has(normalized(alias)));
  const strongAlias = product.aliases.some(name => name.split(/\s+/).length > 1 && containsPhrase(content, name));
  const named = alias ? new RegExp(`(?:^|[^\\p{L}\\p{N}])${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}\\p{N}])`, "u").test(content) : false;
  const brandUsage = alias ? new RegExp(`(?:using|used|tried|with|review of|switch to)\\s+${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+(?:ai|app|notetaker|vs|pricing|review)`, "i").test(content) : false;
  const direct = Boolean(domain || (alias && (!needsContext || strongAlias || (featureMatches.length && (named || brandUsage)))));
  if (!direct) {
    const buyerIntent = /\b(recommend\w*|looking for|anyone|anybody|how (?:do|can|to|would)|what (?:do|is|are|can)|which|alternatives?|replacement|struggl\w*|need (?:a|an|to|help)|can.t|cannot|tools?|software|apps?|workflow|integrat\w*|automate)\b/i.test(content) || title.includes("?");
    if (!buyerIntent || !featureMatches.length) return null;
    const concrete = featureMatches.find(feature => !broadFeatures.has(normalized(feature).replace(/^ai /, "")));
    const matchedWords = new Set(featureMatches.flatMap(featureTokens));
    const supports = [...new Set([...product.features.flatMap(featureTokens), ...product.audiences.flatMap(featureTokens)])]
      .filter(word => !matchedWords.has(word) && tokens.has(word));
    const aiContext = /\bai\b/i.test(content) && product.features.some(feature => /^AI\b/.test(feature));
    if (!concrete && !supports.length && !aiContext) return null;
    return {
      ...post, matchType: "use-case", relevance: 40 + Math.min(20, featureMatches.length * 5 + supports.length * 3),
      matchReason: `Matches ${concrete || featureMatches[0]}${supports[0] ? ` · ${supports[0]}` : ""}`,
    };
  }
  const inTitle = product.aliases.some(name => containsPhrase(title, name));
  return {
    ...post,
    matchType: "mention", relevance: (domain ? 150 : 110) + (inTitle ? 25 : 0) + featureMatches.length * 8,
    matchReason: domain ? `Mentions ${domain}` : `Mentions ${alias}${featureMatches[0] ? ` · ${featureMatches[0]}` : ""}`,
  };
}

const commonNames = new Set("linear notion fathom buffer loom slack clay cursor arc bolt cal mint ray motion read super reflect clear base flow craft height mercury pulse front plain type scale thread threads reply replies".split(" "));
