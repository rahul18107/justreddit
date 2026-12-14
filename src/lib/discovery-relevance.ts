import "server-only";

import { CONVERSATION_CATEGORY_LABELS, type ConversationCategory, type AiEvaluationStatus, type ProductContext, type RedditPost, record, redditUrl } from "./discovery";
import { localJson, type AiDiagnostic } from "./discovery-ai";
import { discoveryLog } from "./discovery-config";
import { containsPhrase, matchProductPost, aiProductSummary } from "./product-context";
import { aiSettings } from "./discovery-ai-config";
import { evidenceWords } from "./business-profile";
import { broadAudienceMatch, broaderSearchQueries } from "./discovery-expansion";

export function semanticTokens(text: string) {
  const stop = new Set("the and for with your you our this that what how can does anyone using use from have has are was will would should best tool tools software app apps product people need want help about into more very not their them they please looking".split(" "));
  return [...new Set(text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").map(word => {
    if (/^(notes?|notetakers?|minutes|recaps?|remember\w*|forget\w*|forgot\w*|record\w*|transcri\w*|summari\w*|summary|summaries)$/.test(word)) return "capture";
    if (/^(meetings?|calls?|conversations?|chats?|zoom|videocalls?)$/.test(word)) return "conversation";
    if (/^(sync\w*|integrat\w*|connect\w*)$/.test(word)) return "integration";
    if (/^(automat\w*)$/.test(word)) return "automation";
    if (/^(postgresql|postgres)$/.test(word)) return "postgres";
    if (/^(recruit\w*|hiring|candidates?)$/.test(word)) return "recruiting";
    return word.length > 4 ? word.replace(/s$/, "") : word;
  }).filter(word => word.length >= 3 && !stop.has(word)))];
}

function conversationSignals(post: RedditPost, product: ProductContext) {
  const text = `${post.title} ${post.text || ""}`;
  const brandMention = matchProductPost(post, product)?.matchType === "mention";
  const buyerIntent = /\b(worth (?:buying|paying)|buy(?:ing)?|purchase|pricing|subscription|budget|looking for (?:a|an)|switch(?:ing)? (?:to|from))\b/i.test(text);
  let category: ConversationCategory = "category-discussions";
  if (/\b(favou?rite|daily drivers?|go.to tools)\b/i.test(text)) category = "favourite-tools";
  else if (/\b(i (?:built|made|created)|we (?:built|made)|showcase|show off|my (?:new )?(?:app|project|tool)|launched)\b/i.test(text)) category = "product-showcases";
  else if (/\b(alternatives?|compar\w*|versus|vs|free (?:and|vs) paid)\b/i.test(text)) category = "alternatives-comparisons";
  else if (/\b(recommend\w*|best|essential)\b|what.{0,50}(?:app|tool).{0,30}install/i.test(text)) category = "product-recommendations";
  else if (/\b(discover\w*|lesser.known|hidden gems?|interesting finds?|apps that should)\b|\d+ free apps/i.test(text)) category = "product-discovery";
  else if (/\b(workflows?|how (?:do|can|to)|automat\w*|integrat\w*|sync\w*|manual|forget\w*)\b/i.test(text)) category = "workflow-discussions";
  else if (buyerIntent) category = "buyer-intent";
  if (brandMention) category = "direct-brand-mentions";
  return { brandMention, buyerIntent, category };
}

function participationGuard(post: RedditPost, proposed: number, reason: string) {
  if (post.isLocked || post.isArchived) return { participationOpportunityScore: 0, participationStatus: "restricted" as const, participationReason: "This post is locked or archived; participation is unavailable." };
  const rules = (post.communityRules || []).join(" ");
  if (/\b(no|not allowed|prohibit\w*|bann?\w*)\b.{0,65}(?:self.promo|promot\w*|advertis\w*|commercial|affiliate)|(?:self.promo\w*|promot\w*|advertis\w*|commercial|affiliate).{0,50}\b(?:not allowed|prohibited|banned)\b/i.test(rules)) {
    return { participationOpportunityScore: Math.min(20, proposed), participationStatus: "discussion-only" as const, participationReason: "Supplied community rules restrict promotion. Consider only useful, non-promotional discussion that follows those rules." };
  }
  if (!rules) {
    const explanation = /\b(promot\w*|advertis\w*|mention\w*|link\w*|pitch\w*)\b/i.test(reason) ? "A useful, non-promotional contribution may fit this discussion." : reason.slice(0, 220);
    return { participationOpportunityScore: Math.min(60, proposed), participationStatus: "rules-unknown" as const, participationReason: `${explanation} Subreddit rules were not supplied; check them before participating. Promotional permission is unverified.` };
  }
  return { participationOpportunityScore: proposed, participationStatus: "potential-opportunity" as const, participationReason: `${reason.slice(0, 260)} Follow the supplied community rules; avoid unsolicited promotion.` };
}

// An explicitly labeled provisional estimate, never presented as semantic AI evaluation.
export function basicRelevance(post: RedditPost, product: ProductContext): RedditPost {
  const signals = conversationSignals(post, product);
  const audience = product.audienceDiscovery;
  const context = [product.category, product.description, product.industry, ...product.features, ...product.audiences, ...(product.problems || []), ...(product.useCases || []), ...(audience?.adjacentInterests || []), ...(audience?.ecosystem || []), ...(audience?.activities || [])].filter(Boolean).join(" ");
  const text = `${post.title} ${post.text || ""} ${(post.commentsPreview || []).map(comment => comment.text).join(" ")}`;
  const terms = new Set([...semanticTokens(context), ...evidenceWords(context)]);
  const overlap = [...new Set([...semanticTokens(text), ...evidenceWords(text)])].filter(word => terms.has(word));
  const activity = signals.category !== "category-discussions" || /\b(shar(?:e|ing)|collection|roundup|resources|tips|experiences?)\b/i.test(post.title);
  const competitor = (product.competitors || []).some(name => containsPhrase(text, name));
  const categoryContext = broadAudienceMatch(post, product);
  const fit = Math.max(categoryContext ? 45 : 0, overlap.length >= 2 ? activity ? Math.min(88, 70 + overlap.length * 3) : overlap.length >= 3 ? Math.min(65, 36 + overlap.length * 3) : 30 : signals.brandMention ? 60 : competitor ? 65 : overlap.length ? 20 : 0);
  const category = competitor && signals.category === "category-discussions" ? "alternatives-comparisons" : signals.category;
  const opportunity = fit < 40 ? 5 : /\?|\b(recommend\w*|share your|what.*favou?rite|feedback|suggestions)\b/i.test(text) ? 75 : category === "product-showcases" ? 40 : 30;
  const reason = categoryContext && fit <= 65 ? `Related to ${categoryContext}. This is a broader audience conversation, without a required brand or feature mention. Basic estimate.` : fit >= 40 ? `Audience ecosystem overlap: ${overlap.slice(0, 4).join(", ") || "business discussion"}. Basic estimate; a complaint or purchase is not required.` : "Only incidental or insufficient audience context was found. Basic estimate.";
  return { ...post, audienceFitScore: fit, relevance: fit, brandMention: signals.brandMention, buyerIntent: signals.buyerIntent, conversationCategory: category,
    matchType: signals.brandMention ? "mention" : competitor ? "competitor" : "use-case", audienceFitReason: reason, matchReason: reason,
    ...participationGuard(post, opportunity, opportunity >= 70 ? "The conversation appears to invite relevant contributions." : "Observe the discussion and contribute only if you can add useful context."), evaluationMode: "basic" };
}

export async function evaluateConversations(posts: RedditPost[], product: ProductContext, budgetMs?: number): Promise<{ posts: RedditPost[]; status: AiEvaluationStatus }> {
  const baseline = posts.map(post => basicRelevance(post, product));
  if (!posts.length) return { posts: baseline, status: { state: "no-candidates", reason: "No Reddit posts were returned to evaluate.", evaluated: 0, total: 0 } };
  let diagnostic: AiDiagnostic | undefined;
  const settings = aiSettings();
  const started = Date.now();
  const result = await localJson("Evaluate AUDIENCE CONVERSATIONS semantically. Read the business offering, target audiences, adjacent interests, ecosystem and activities, then each real Reddit title/body/comments. Return TWO INDEPENDENT 0-100 scores: audienceFitScore (audience/category/topic/use-case overlap) and participationOpportunityScore (whether the business can naturally add useful context). High audience fit does NOT require brand mentions, a complaint, alternatives, or buying intent. Tool roundups, favourite resources, useful finds, showcases and everyday workflows can be highly relevant, especially for directories and discovery platforms. Directory makers AND users can belong to the audience. Incidental platform words and popularity alone do not establish fit. Direct brand mentions and buyer intent are separate signals, not score bonuses. High fit may have LOW opportunity, e.g. a closed showcase or a discussion forbidding promotion. Never assume a subreddit permits promotion. If rules are absent, explicitly say unknown, favor non-promotional contributions and do not recommend advertising. Respect supplied rules, locked and archived metadata. Listed products are ecosystem context, not the directory's own capabilities. Use only supplied evidence; audience hypotheses are not customer research. Classify using the supplied conversation categories, explain audience fit and participation separately, and report buyerIntent only when explicit buying/solution-seeking/switching evidence exists. Preserve source IDs; do not invent posts, rules, sources or metrics. Return the requested JSON.", {
    objective: "audience-conversations", conversationCategories: CONVERSATION_CATEGORY_LABELS,
    product: { ...aiProductSummary(product), broaderAudienceCategories: broaderSearchQueries(product), broadDiscussionPolicy: "Indirect discussion of the evidenced category is relevant without specific features or brand mentions. A retrieval query alone is not proof: read each actual title and body. Incidental platform words and unrelated subjects are insufficient." },
    posts: posts.slice(0, 20).map(post => ({ id: post.id, title: post.title, text: post.text, subreddit: post.subreddit, comments: post.commentsPreview, communityRules: post.communityRules || null, locked: post.isLocked ?? null, archived: post.isArchived ?? null })),
  }, { type: "object", properties: { results: { type: "array", items: { type: "object", properties: {
    id: { type: "string" }, audienceFitScore: { type: "number", minimum: 0, maximum: 100 }, participationOpportunityScore: { type: "number", minimum: 0, maximum: 100 },
    audienceFitReason: { type: "string", maxLength: 180, description: "One brief sentence explaining audience context." }, participationReason: { type: "string", maxLength: 180, description: "One brief sentence explaining contribution opportunity, not a promotional script." }, category: { type: "string", enum: Object.keys(CONVERSATION_CATEGORY_LABELS) }, buyerIntent: { type: "boolean" },
  }, required: ["id", "audienceFitScore", "participationOpportunityScore", "audienceFitReason", "participationReason", "category", "buyerIntent"], additionalProperties: false } } }, required: ["results"], additionalProperties: false }, undefined, budgetMs, { task: "reddit_relevance", onStatus: value => { diagnostic = value; } });
  const unavailable = (reason?: string) => {
    const code = diagnostic?.code && diagnostic.code !== "active" ? diagnostic.code : "invalid_evaluations";
    discoveryLog("relevance_evaluated", { provider: settings.provider, status: "unavailable", reason: code, evaluated: 0, total: posts.length, durationMs: Date.now() - started });
    return { posts: baseline, status: { state: "unavailable" as const, reason: reason || (diagnostic?.code !== "active" ? diagnostic?.message : undefined) || "AI evaluation unavailable: the model returned no valid evaluations. Scores use basic matching.", code, model: diagnostic?.model, provider: settings.provider, evaluated: 0, total: posts.length } };
  };
  if (!Array.isArray(result?.results)) return unavailable();
  const evaluations = new Map(result.results.map(value => { const item = record(value); return [String(item.id), item]; }));
  const evaluated = baseline.map(post => {
    const item = evaluations.get(post.id);
    if (!item || ![item.audienceFitScore, item.participationOpportunityScore].every(value => typeof value === "number" && Number.isFinite(value)) || typeof item.audienceFitReason !== "string" || !item.audienceFitReason.trim() || typeof item.participationReason !== "string" || !item.participationReason.trim() || !Object.hasOwn(CONVERSATION_CATEGORY_LABELS, String(item.category)) || typeof item.buyerIntent !== "boolean") return post;
    // Direct-mention labels require independently checkable brand evidence.
    const direct = matchProductPost(post, product)?.matchType === "mention";
    const competitor = (product.competitors || []).some(name => containsPhrase(`${post.title} ${post.text || ""}`, name));
    return {
      ...post, audienceFitScore: Math.max(0, Math.min(100, Math.round(item.audienceFitScore as number))), relevance: Math.max(0, Math.min(100, Math.round(item.audienceFitScore as number))),
      brandMention: direct, buyerIntent: item.buyerIntent,
      conversationCategory: direct ? "direct-brand-mentions" as const : item.category === "direct-brand-mentions" ? "category-discussions" as const : item.category as ConversationCategory,
      matchType: direct ? "mention" as const : competitor && item.category === "alternatives-comparisons" ? "competitor" as const : "use-case" as const,
      audienceFitReason: item.audienceFitReason.trim().slice(0, 350), matchReason: item.audienceFitReason.trim().slice(0, 350),
      ...participationGuard(post, Math.max(0, Math.min(100, Math.round(item.participationOpportunityScore as number))), item.participationReason.trim()),
      evaluationMode: settings.provider === "cloudflare" ? "cloudflare-ai" as const : "local-ai" as const,
    };
  });
  const count = evaluated.filter(post => post.evaluationMode === "local-ai" || post.evaluationMode === "cloudflare-ai").length;
  discoveryLog("relevance_evaluated", { provider: settings.provider, status: count === posts.length ? "active" : count ? "partial" : "invalid_evaluations", evaluated: count, total: posts.length, durationMs: Date.now() - started });
  if (!count) return unavailable("AI evaluation unavailable: no valid scores were returned for these posts. Scores use basic matching.");
  const label = settings.provider === "cloudflare" ? "Cloudflare AI" : "Local AI";
  return { posts: evaluated, status: { state: count === posts.length ? "active" : "partial", model: diagnostic?.model || settings.model, provider: settings.provider, evaluated: count, total: posts.length, reason: count === posts.length ? `${label} evaluated ${count} Reddit ${count === 1 ? "post" : "posts"} against the business profile.` : `${label} evaluated ${count} of ${posts.length} posts. Other scores use basic matching.` } };
}

export async function evaluateRelevance(posts: RedditPost[], product: ProductContext): Promise<RedditPost[]> {
  return (await evaluateConversations(posts, product)).posts;
}

export function canonicalPostUrl(value: string) {
  const safe = redditUrl(value);
  if (!safe) return null;
  const match = new URL(safe).pathname.match(/^\/r\/([^/]+)\/comments\/([a-zA-Z0-9]+)(?:\/|$)/);
  return match ? `https://www.reddit.com/r/${match[1].toLowerCase()}/comments/${match[2].toLowerCase()}/` : null;
}

export function deduplicatePosts(posts: RedditPost[]) {
  const unique: RedditPost[] = [];
  const fingerprint = (post: RedditPost) => semanticTokens(`${post.title} ${(post.text || "").slice(0, 180)}`);
  const identity = (post: RedditPost) => new Set([
    `id:${post.id.replace(/^t3_/, "").toLowerCase()}`, canonicalPostUrl(post.url),
    post.crosspostParentId ? `id:${post.crosspostParentId.replace(/^t3_/, "").toLowerCase()}` : null,
    post.crosspostParentUrl ? canonicalPostUrl(post.crosspostParentUrl) : null,
    ...(post.crossposts || []).flatMap(item => [`id:${item.id.replace(/^t3_/, "").toLowerCase()}`, canonicalPostUrl(item.url)]),
  ].filter((value): value is string => Boolean(value)));
  for (const post of posts) {
    const url = canonicalPostUrl(post.url);
    if (!url) continue;
    const id = post.id.replace(/^t3_/, "").toLowerCase();
    const words = fingerprint(post);
    let merged: RedditPost = { ...post, id, url };
    for (let index = unique.length - 1; index >= 0; index--) {
      const item = unique[index];
      const keys = identity(merged); const matchingIdentity = [...identity(item)].some(key => keys.has(key));
      const other = fingerprint(item);
      const common = words.filter(word => other.includes(word)).length;
      const nearDuplicate = post.title.length > 45 && item.title.length > 45 && words.length >= 7 && other.length >= 7 && common / new Set([...words, ...other]).size >= 0.9;
      if (!matchingIdentity && !nearDuplicate) continue;
      unique.splice(index, 1);
      // Prefer the actual original when it is available, even if it arrives last.
      const originalArrived = item.crosspostParentId === merged.id || canonicalPostUrl(item.crosspostParentUrl || "") === merged.url;
      const base = originalArrived ? merged : item; const extra = originalArrived ? item : merged;
      const samePost = base.id === extra.id || base.url === extra.url;
      const references = [...(base.crossposts || []), ...(extra.crossposts || []), ...(!samePost ? [{ id: extra.id, url: extra.url, subreddit: extra.subreddit }] : [])];
      merged = { ...base, topics: [...new Set([...base.topics, ...extra.topics])],
        // Votes, dates, comments and text belong to their actual source post.
        text: samePost ? base.text || extra.text : base.text,
        score: samePost ? base.score ?? extra.score : base.score,
        comments: samePost ? base.comments ?? extra.comments : base.comments,
        postedAt: samePost ? base.postedAt || extra.postedAt : base.postedAt,
        commentsPreview: samePost ? base.commentsPreview || extra.commentsPreview : base.commentsPreview,
        communityRules: samePost ? base.communityRules || extra.communityRules : base.communityRules,
        discoveryScope: base.discoveryScope === "specific" || extra.discoveryScope === "specific" ? "specific" : base.discoveryScope || extra.discoveryScope,
        crosspostParentId: base.crosspostParentId || (samePost ? extra.crosspostParentId : undefined),
        crosspostParentUrl: base.crosspostParentUrl || (samePost ? extra.crosspostParentUrl : undefined),
        crossposts: [...new Map(references.filter(reference => reference.id !== base.id).map(reference => [reference.id, reference])).values()],
      };
    }
    unique.push(merged);
  }
  return unique;
}

export function rankConversations(posts: RedditPost[], minimum = 40) {
  return deduplicatePosts(posts).filter(post => (post.audienceFitScore ?? post.relevance ?? 0) >= minimum).sort((a, b) =>
    (b.audienceFitScore ?? b.relevance ?? 0) - (a.audienceFitScore ?? a.relevance ?? 0) ||
    (b.participationOpportunityScore ?? 0) - (a.participationOpportunityScore ?? 0) ||
    (Date.parse(b.postedAt || "") || 0) - (Date.parse(a.postedAt || "") || 0)).slice(0, 30);
}
