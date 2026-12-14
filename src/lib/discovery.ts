export type DiscoveryFailureDetails = {
  code?: string; retryable?: boolean; retryAfterMs?: number; uncertainSubmission?: boolean;
  httpStatus?: number; providerHttpStatus?: number;
};

export class DiscoveryError extends Error {
  constructor(message: string, public status = 400, public details: DiscoveryFailureDetails = {}) {
    super(message);
  }
}

export type WebsitePreview = {
  url: string;
  name: string;
  description: string;
  headings: string[];
  pages: string[];
  topics: string[];
  product: ProductContext;
};

export type ProductContext = {
  name: string;
  domain: string;
  domains?: string[];
  aliases: string[];
  features: string[];
  audiences: string[];
  evidence: WebsiteEvidence[];
  description?: string;
  industry?: string | null;
  category?: string | null;
  problems?: string[];
  useCases?: string[];
  competitors?: string[];
  terminology?: string[];
  painPoints?: string[];
  subreddits?: string[];
  analysisMode?: "local-ai" | "cloudflare-ai" | "basic";
  aiUnderstanding?: { state: "active" | "unavailable" | "repaired"; provider: string; model: string; reason: string; code?: string };
  queryPlan?: DiscoveryQuery[];
  queryPlanVersion?: number;
  queryPlanMode?: "ai" | "basic";
  discoveryMode?: "audience-conversations";
  audienceDiscovery?: AudienceDiscovery;
  businessType?: BusinessType | null;
  businessTypeLabel?: string | null;
  purpose?: string | null;
  sourceBlocks?: WebsiteEvidence[];
  secondaryNames?: string[];
  fieldEvidence?: Record<string, AttributeEvidence[]>;
  classificationConfidence?: number;
  validation?: { status: "validated" | "insufficient" | "repaired"; issues: string[]; aiReviewed: boolean };
};

export type BusinessType = "SaaS product" | "Consumer application" | "Developer tool" | "Marketplace" | "Directory" | "Community" | "Media/publication" | "Agency/service business" | "E-commerce store" | "Portfolio/showcase platform" | "Educational platform" | "Other";
export type WebsiteEvidence = {
  text: string;
  url: string;
  id?: string;
  scope?: "primary" | "secondary";
  kind?: "metadata" | "hero" | "about" | "product" | "service" | "pricing" | "body" | "schema" | "functional-action" | "listing" | "navigation" | "footer";
  weight?: number;
};
export type AttributeEvidence = { value: string; sourceUrl: string; supportingText: string; confidence: number; evidenceId: string };

export type QueryCategory = "brand" | "category" | "recommendation" | "discovery" | "community" | "problem" | "audience" | "competitor" | "buying-intent" | "use-case";
export const QUERY_CATEGORY_LABELS: Record<QueryCategory, string> = { brand: "Direct brand discovery", category: "Category discussions", recommendation: "Recommendations and favourite tools", discovery: "Product discovery", community: "Community participation and showcases", problem: "Problems and frustrations", audience: "Audience interests", competitor: "Alternatives and comparisons", "buying-intent": "Buying intent", "use-case": "Workflows and use cases" };
export type DiscoveryQuery = { text: string; category: QueryCategory; priority: number; subreddit?: string; reason?: string; source?: "ai" | "basic" | "user"; strategy?: "specific" | "broader" | "community" };
export type AudienceDiscovery = {
  offering: string; audiences: string[]; goals: string[]; problems: string[]; frustrations: string[];
  alternatives: string[]; recommendations: string[]; buyingDecisions: string[]; inferred: true;
  adjacentInterests?: string[]; ecosystem?: string[]; activities?: string[]; conversationTypes?: string[];
};
export const CONVERSATION_CATEGORY_LABELS = {
  "product-recommendations": "Product recommendations", "product-discovery": "Product discovery",
  "category-discussions": "Category discussions", "favourite-tools": "Favourite tools and resources",
  "product-showcases": "Product showcases", "workflow-discussions": "Workflow discussions",
  "alternatives-comparisons": "Alternatives and comparisons", "direct-brand-mentions": "Direct brand mentions",
  "buyer-intent": "Buyer-intent discussions",
} as const;
export type ConversationCategory = keyof typeof CONVERSATION_CATEGORY_LABELS;
export type DiscoveryStage = "understanding" | "generating" | "discovering" | "evaluating" | "ranking" | "complete";

export type CreatorProfile = {
  handle: string;
  displayName: string | null;
  bio: string | null;
  totalKarma: number | null;
  postKarma: number | null;
  commentKarma: number | null;
  posts: number | null;
  joinedAt: string | null;
  url: string;
};

export type RedditPost = {
  id: string;
  url: string;
  title: string;
  subreddit: string;
  author: string | null;
  text: string | null;
  score: number | null;
  comments: number | null;
  postedAt: string | null;
  topics: string[];
  matchReason?: string;
  matchType?: "mention" | "use-case" | "competitor";
  relevance?: number;
  audienceFitScore?: number;
  participationOpportunityScore?: number;
  conversationCategory?: ConversationCategory;
  audienceFitReason?: string;
  participationReason?: string;
  participationStatus?: "rules-unknown" | "restricted" | "discussion-only" | "potential-opportunity";
  brandMention?: boolean;
  buyerIntent?: boolean;
  communityRules?: string[];
  isLocked?: boolean;
  isArchived?: boolean;
  crosspostParentId?: string;
  crosspostParentUrl?: string;
  crossposts?: { id: string; url: string; subreddit: string }[];
  commentsPreview?: { id: string; text: string; author: string | null; score: number | null }[];
  evaluationMode?: "local-ai" | "cloudflare-ai" | "basic";
  discoveryScope?: "specific" | "broader";
};

export type SearchResults = {
  posts: RedditPost[];
  topics: string[];
  warnings: string[];
  fetchedAt: string;
  productName: string;
  filteredCount: number;
  queriesExecuted?: number;
  apiCalls?: number;
  analysisMode?: "local-ai" | "cloudflare-ai" | "basic";
  aiEvaluation?: AiEvaluationStatus;
  queryStatuses?: QueryStatus[];
  queriesSucceeded?: number;
  queriesFailed?: number;
  queriesEmpty?: number;
  queriesSkipped?: number;
  queryPlan?: (DiscoveryQuery & { selected: boolean })[];
  audienceDiscovery?: AudienceDiscovery;
  discoveryMode?: "audience-conversations";
  broaderSearchUsed?: boolean;
};

export type AiEvaluationStatus = {
  state: "pending" | "active" | "partial" | "unavailable" | "no-candidates";
  reason: string; code?: string; model?: string; provider?: string; evaluated: number; total: number;
};

export type QueryStatus = {
  query: string; state: "queued" | "running" | "retrying" | "recovering" | "succeeded" | "empty" | "failed" | "skipped";
  attempts: number; retryCount: number; resultCount: number; durationMs?: number;
  httpStatus?: number; providerHttpStatus?: number; failureReason?: string; nextAttemptAt?: string;
};

export type DiscoveryJobView = {
  jobId: string;
  stage: DiscoveryStage;
  status: "running" | "paused" | "complete" | "partial" | "unavailable";
  canContinue?: boolean;
  message: string;
  queriesCompleted: number;
  queriesPlanned: number;
  results: SearchResults;
  nextPollMs: number;
};

export function normalizeHandle(value: unknown) {
  if (typeof value !== "string" || value.length > 200) throw new DiscoveryError("Enter a Reddit username or profile link.");
  let handle = value.trim();
  if (/^https?:\/\//i.test(handle)) {
    let url: URL;
    try { url = new URL(handle); } catch { throw new DiscoveryError("Enter a valid Reddit profile link."); }
    if (!["reddit.com", "www.reddit.com", "old.reddit.com"].includes(url.hostname) || !/^\/(user|u)\/[^/]+\/?$/.test(url.pathname)) {
      throw new DiscoveryError("Use a reddit.com user profile link.");
    }
    handle = url.pathname.split("/")[2];
  }
  handle = handle.replace(/^\/?u\//i, "").replace(/\/$/, "");
  if (!/^[a-zA-Z0-9_-]{3,20}$/.test(handle)) throw new DiscoveryError("Enter a Reddit username with 3–20 letters, numbers, underscores, or hyphens.");
  return handle.toLowerCase();
}

export function normalizeTopics(value: unknown): string[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 3) throw new DiscoveryError("Choose one to three short search topics.");
  const topics = value.map(topic => {
    if (typeof topic !== "string") throw new DiscoveryError("Enter valid search topics.");
    const clean = topic.trim().replace(/\s+/g, " ");
    if (clean.length < 2 || clean.length > 70 || clean.split(" ").length > 7 || !/^[\p{L}\p{N} .+#&'-]+$/u.test(clean)) {
      throw new DiscoveryError("Keep each topic to 1–7 words, up to 70 characters.");
    }
    return clean;
  });
  return [...new Map(topics.map(topic => [topic.toLowerCase(), topic])).values()];
}

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function optionalText(value: unknown, max = 1000): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

export function optionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function optionalDate(value: unknown): string | null {
  const text = optionalText(value, 50);
  return text && Number.isFinite(Date.parse(text)) ? new Date(text).toISOString() : null;
}

export function redditUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value, "https://www.reddit.com");
    return url.protocol === "https:" && ["reddit.com", "www.reddit.com", "old.reddit.com"].includes(url.hostname) && !url.username && !url.password && !url.port ? url.href : null;
  } catch { return null; }
}
