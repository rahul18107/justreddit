import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { DiscoveryError, optionalNumber, optionalText, record, type AiEvaluationStatus, type DiscoveryJobView, type DiscoveryQuery, type DiscoveryStage, type ProductContext, type QueryStatus, type RedditPost } from "./discovery";
import { discoveryConfig, discoveryLog } from "./discovery-config";
import { generateQueryPlan } from "./discovery-planner";
import { basicRelevance, deduplicatePosts, evaluateConversations, rankConversations } from "./discovery-relevance";
import { readState, writeState } from "./discovery-store";
import { normalizePosts } from "./discovery-server";
import { createMonidProvider, type ProviderAction, type ProviderRun, type RedditProvider } from "./reddit-provider";
import { aiCacheIdentity, aiSettings } from "./discovery-ai-config";
import { broaderSearchQueries } from "./discovery-expansion";

type Action = ProviderAction & {
  id: string; label: string; state: "queued" | "starting" | "running" | "recovering" | "done" | "failed" | "skipped";
  attempts: number; nextAt: number; runId?: string; startedAt?: number;
  firstStartedAt?: number; completedAt?: number; pollFailures?: number; recoveryAttempts?: number;
  resultCount?: number; httpStatus?: number; providerHttpStatus?: number; failureReason?: string; failureCode?: string;
  strategy?: "specific" | "broader" | "community";
};
type Job = {
  id: string; product: ProductContext; edits: string[]; window: "this-week" | "this-month";
  plan: DiscoveryQuery[]; stage: DiscoveryStage; phase: "search" | "enrich";
  status: DiscoveryJobView["status"]; candidates: RedditPost[]; actions: Action[];
  warnings: string[]; calls: number; createdAt: number; expires: number;
  deadlineAt?: number; searchDeadlineAt?: number;
  continuationCount?: number; pausedForBudget?: boolean;
  lease?: string; leaseExpires?: number; quotaBlocked?: boolean; blockedUntil?: number; aiEvaluation?: AiEvaluationStatus; evaluationOffset?: number;
};

const messages: Record<DiscoveryStage, string> = {
  understanding: "Understanding your product.", generating: "Generating Reddit search queries.", discovering: "Discovering Reddit conversations.",
  evaluating: "Evaluating relevance.", ranking: "Ranking results.", complete: "Discovery complete.",
};

function jobKey(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new DiscoveryError("Invalid discovery job.", 404);
  return `job:${id}`;
}

function resumableFailure(operation: Action) {
  return operation.failureCode === "search_budget" || operation.state === "failed" && ["network_error", "request_timeout", "gateway_http_error"].includes(operation.failureCode || "");
}

function publicJob(job: Job): DiscoveryJobView {
  const scored = job.candidates.map(post => post.audienceFitScore === undefined ? basicRelevance(post, job.product) : post);
  const minimum = discoveryConfig().minAudienceFit;
  const ai = aiSettings();
  const queries: QueryStatus[] = job.actions.filter(action => action.endpoint === "/free/reddit/search").map(operation => ({
    query: operation.label,
    state: operation.state === "done" ? operation.resultCount === 0 ? "empty" : "succeeded" : operation.state === "starting" ? "running" : operation.state === "queued" && operation.attempts > 0 ? "retrying" : operation.state,
    attempts: operation.attempts, retryCount: Math.max(0, operation.attempts - 1), resultCount: operation.resultCount || 0,
    durationMs: operation.firstStartedAt || operation.startedAt ? Math.max(0, (operation.completedAt || Date.now()) - (operation.firstStartedAt || operation.startedAt!)) : undefined,
    httpStatus: operation.httpStatus, providerHttpStatus: operation.providerHttpStatus,
    failureReason: operation.state === "recovering" ? "The initial response was lost. Checking Monid's saved run without submitting again."
      : operation.state === "running" && operation.failureReason ? "The last result check failed. Waiting to check the same Monid run again."
      : operation.failureReason,
    nextAttemptAt: ["queued", "recovering", "running"].includes(operation.state) && operation.nextAt > Date.now() ? new Date(operation.nextAt).toISOString() : undefined,
  }));
  const waiting = job.actions.filter(operation => ["queued", "running", "recovering"].includes(operation.state)).map(operation => Math.max(operation.nextAt, operation.state === "queued" ? job.blockedUntil || 0 : 0));
  return {
    jobId: job.id, stage: job.stage, status: job.status,
    canContinue: (job.status === "paused" || job.actions.some(resumableFailure)) && (job.continuationCount || 0) < discoveryConfig().continuations,
    message: job.status === "paused" ? "Some searches are still pending. Check results to continue this search." : job.quotaBlocked ? "Free quota reached. Preserving the conversations already collected." : messages[job.stage],
    queriesCompleted: job.actions.filter(action => action.endpoint === "/free/reddit/search" && ["done", "failed", "skipped"].includes(action.state)).length,
    queriesPlanned: job.actions.filter(action => action.endpoint === "/free/reddit/search").length,
    nextPollMs: waiting.length ? Math.max(discoveryConfig().pollInterval, Math.min(2500, Math.min(...waiting) - Date.now())) : discoveryConfig().pollInterval,
    results: {
      posts: rankConversations(scored, minimum), topics: job.plan.map(query => query.text), warnings: [...new Set(job.warnings)],
      fetchedAt: new Date(job.createdAt).toISOString(), productName: job.product.name,
      filteredCount: deduplicatePosts(scored).filter(post => (post.audienceFitScore ?? 0) < minimum).length,
      queriesExecuted: job.actions.filter(action => action.endpoint === "/free/reddit/search" && action.attempts > 0).length,
      apiCalls: job.calls, analysisMode: scored.some(post => post.evaluationMode === "cloudflare-ai") ? "cloudflare-ai" : scored.some(post => post.evaluationMode === "local-ai") ? "local-ai" : "basic",
      queryStatuses: queries, queriesSucceeded: queries.filter(query => ["succeeded", "empty"].includes(query.state)).length,
      queriesFailed: queries.filter(query => query.state === "failed").length, queriesEmpty: queries.filter(query => query.state === "empty").length,
      queriesSkipped: queries.filter(query => query.state === "skipped").length,
      queryPlan: job.plan.map(query => ({ ...query, selected: job.actions.some(operation => operation.endpoint === "/free/reddit/search" && operation.body.query === query.text) })),
      audienceDiscovery: job.product.audienceDiscovery,
      discoveryMode: "audience-conversations",
      broaderSearchUsed: job.actions.some(item => item.strategy === "broader" || item.strategy === "community"),
      aiEvaluation: job.aiEvaluation || { state: ai.ready ? "pending" : "unavailable", provider: ai.provider, model: ai.model, evaluated: 0, total: scored.length, reason: ai.ready ? "AI evaluation pending. Scores shown while searching use provisional basic matching." : `AI evaluation unavailable: set ${ai.missing.join(" and ")} in the server environment. Scores use basic matching.`, code: ai.ready ? undefined : "missing_model_configuration" },
    },
  };
}

function action(endpoint: Action["endpoint"], body: Action["body"], label: string): Action {
  return { id: randomUUID(), endpoint, body, label, state: "queued", attempts: 0, nextAt: 0 };
}

export function selectSearchQueries(plan: DiscoveryQuery[], maximum: number) {
  const chosen: DiscoveryQuery[] = [];
  const brandLimit = maximum >= 10 ? 2 : 1;
  const add = (query: DiscoveryQuery | undefined) => {
    if (query && chosen.length < maximum && !chosen.some(item => item.text.toLowerCase() === query.text.toLowerCase()) &&
      (query.category !== "brand" || chosen.filter(item => item.category === "brand").length < brandLimit)) chosen.push(query);
  };
  // Spend the limited budget across audience activities before brand monitoring.
  for (const category of ["category", "recommendation", "discovery", "use-case", "community", "competitor", "brand", "audience", "problem", "buying-intent"]) add(plan.find(query => query.category === category));
  plan.forEach(add);
  return chosen;
}

export async function createDiscoveryJob(product: ProductContext, edits: string[], window: unknown): Promise<DiscoveryJobView> {
  if (window !== "this-week" && window !== "this-month") throw new DiscoveryError("Choose the past week or past month.");
  const config = discoveryConfig();
  product = { ...product, discoveryMode: "audience-conversations" };
  const signature = createHash("sha256").update(JSON.stringify({ objective: "audience-conversations", product, edits, window, model: aiCacheIdentity(), version: 7 })).digest("hex");
  const indexKey = `job-index:${signature}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const index = await readState<{ id: string }>(indexKey);
    if (index) {
      const existing = await readState<Job>(jobKey(index.value.id));
      if (existing) {
        if (existing.value.status === "paused" || existing.value.actions.some(resumableFailure)) return resumeDiscoveryJob(existing.value.id);
        return publicJob(existing.value);
      }
    }
    const now = Date.now();
    const job: Job = {
      id: randomUUID(), product, edits, window, plan: product.queryPlan || [], stage: "generating", phase: "search", status: "running",
      candidates: [], actions: [], warnings: [], calls: 0, createdAt: now, expires: now + config.jobLifetime,
      deadlineAt: now + config.jobTimeout, searchDeadlineAt: now + Math.min(config.searchBudget, config.jobTimeout - config.evaluationTimeout),
    };
    await writeState(jobKey(job.id), job, null, job.expires);
    if (await writeState(indexKey, { id: job.id }, index?.version ?? null, now + config.cacheLifetime)) {
      discoveryLog("job_created", { job: job.id, mode: product.analysisMode || "basic" });
      return publicJob(job);
    }
  }
  throw new DiscoveryError("Discovery is busy. Please try again shortly.", 503);
}

export async function getDiscoveryJob(id: string) {
  const entry = await readState<Job>(jobKey(id));
  if (!entry) throw new DiscoveryError("This discovery session expired. Start a new search.", 404);
  return publicJob(entry.value);
}

export async function resumeDiscoveryJob(id: string): Promise<DiscoveryJobView> {
  const key = jobKey(id);
  const entry = await readState<Job>(key);
  if (!entry) throw new DiscoveryError("This discovery session expired. Start a new search.", 404);
  const job = entry.value;
  if (job.status === "running" || (job.leaseExpires || 0) > Date.now()) return publicJob(job);
  const config = discoveryConfig();
  const recoverable = job.actions.some(resumableFailure);
  if ((job.status !== "paused" && !recoverable) || (job.continuationCount || 0) >= config.continuations) return publicJob(job);
  const now = Date.now();
  for (const operation of job.actions) {
    // Repair jobs stopped by the previous cutoff without replaying accepted POSTs.
    if (resumableFailure(operation)) {
      operation.state = operation.runId ? "running" : operation.attempts ? "recovering" : "queued";
      operation.failureCode = undefined; operation.failureReason = undefined; operation.completedAt = undefined;
      operation.pollFailures = 0; operation.recoveryAttempts = 0;
      operation.nextAt = 0;
    }
  }
  job.continuationCount = (job.continuationCount || 0) + 1;
  job.pausedForBudget = false; job.status = "running";
  job.stage = job.actions.some(item => ["queued", "starting", "running", "recovering"].includes(item.state)) ? "discovering" : "evaluating";
  job.evaluationOffset = undefined;
  job.deadlineAt = now + config.jobTimeout;
  job.searchDeadlineAt = now + Math.min(config.searchBudget, config.jobTimeout - config.evaluationTimeout);
  job.warnings = job.warnings.filter(message => !message.startsWith("The search time budget ended.") && !message.startsWith("The one-minute preview budget ended."));
  if (!await writeState(key, job, entry.version, job.expires)) return getDiscoveryJob(id);
  discoveryLog("job_resumed", { job: id, continuation: job.continuationCount, calls: job.calls });
  return publicJob(job);
}

function cacheKey(action: Action) {
  return `reddit-cache:${createHash("sha256").update(JSON.stringify({ endpoint: action.endpoint, body: action.body })).digest("hex")}`;
}

function ingest(job: Job, operation: Action, run: ProviderRun): number {
  if (run.notFound) return 0;
  const output = record(run.output);
  if (operation.endpoint === "/free/reddit/search" || operation.endpoint === "/free/reddit/subreddit-posts") {
    const posts = normalizePosts(run.output, operation.label).map(post => ({ ...post, discoveryScope: operation.strategy === "broader" || operation.strategy === "community" ? "broader" as const : "specific" as const }));
    job.candidates = deduplicatePosts([...job.candidates, ...posts]);
    return posts.length;
  } else if (operation.endpoint === "/free/reddit/post") {
    const post = record(output.post || run.output);
    const normalized = normalizePosts({ posts: [post] }, operation.label);
    // Put enriched data first so the body is retained alongside earlier search topics.
    job.candidates = deduplicatePosts([...normalized, ...job.candidates]);
  } else if (operation.endpoint === "/free/reddit/comments") {
    const comments = Array.isArray(run.output) ? run.output : output.comments;
    const parent = job.candidates.find(post => post.id === operation.body.post || post.url === operation.body.post);
    if (parent && Array.isArray(comments)) parent.commentsPreview = comments.flatMap(value => {
      const comment = record(value); const text = optionalText(comment.text, 1000); const id = optionalText(comment.id, 80);
      return text && id ? [{ id, text, author: optionalText(record(comment.author).handle, 30), score: optionalNumber(comment.likes) }] : [];
    }).slice(0, 10);
  }
  return 0;
}

function scheduleEnrichment(job: Job) {
  const remaining = discoveryConfig().maxCalls - job.calls;
  if (remaining <= 0 || job.quotaBlocked) return;
  const scored = job.candidates.map(post => basicRelevance(post, job.product)).sort((a, b) => (b.relevance || 0) - (a.relevance || 0));
  // A relevant search can match a body that the free search response omits.
  // Use query intent to select a few unknown bodies for retrieval, not to invent a score.
  const promising = scored.filter(post => (post.relevance || 0) >= 25 || (!post.text && post.topics.some(topic =>
    job.plan.some(query => query.text === topic && query.category !== "brand"))));
  for (const post of promising.filter(post => !post.text).slice(0, Math.min(2, remaining))) job.actions.push(action("/free/reddit/post", { post: post.id }, post.topics[0] || "Post details"));
  // Missing post bodies help semantic scoring; optional feeds/comments can wait.
  if (!discoveryConfig().enrichment) return;
  const room = () => remaining - job.actions.filter(item => item.state === "queued").length;
  const subreddit = job.product.subreddits?.[0] || promising.find(post => (post.relevance || 0) >= 40)?.subreddit;
  if (room() > 0 && promising.length < discoveryConfig().targetResults && subreddit && /^[a-zA-Z0-9_]{2,21}$/.test(subreddit)) job.actions.push(action("/free/reddit/subreddit-posts", { subreddit, sort: "top", limit: 10, postedWithin: job.window }, `r/${subreddit}`));
  const discussion = promising.find(post => (post.relevance || 0) >= 40 && post.comments !== 0);
  if (room() > 0 && discussion) job.actions.push(action("/free/reddit/comments", { post: discussion.id, limit: 10 }, discussion.topics[0] || "Conversation comments"));
}

function usefulPosts(job: Job) {
  return rankConversations(job.candidates.map(post => post.audienceFitScore === undefined ? basicRelevance(post, job.product) : post), discoveryConfig().minAudienceFit);
}

function scheduleBroaderSearches(job: Job): boolean {
  const config = discoveryConfig();
  if (!config.fallbackSearches || job.quotaBlocked || (job.blockedUntil || 0) > Date.now() || job.calls >= config.maxCalls || usefulPosts(job).length) return false;
  if (job.actions.some(item => item.strategy === "broader")) return false;
  // A confirmed no-match or irrelevant response triggers expansion, not an API outage.
  if (!job.actions.some(item => item.endpoint === "/free/reddit/search" && item.state === "done")) return false;
  const fallback: Action[] = [];
  const key = (text: string) => text.toLowerCase().split(/\s+/).sort().join(" ");
  for (const text of broaderSearchQueries(job.product)) {
    if (fallback.length >= Math.min(config.fallbackSearches, config.maxCalls - job.calls)) break;
    const previous = job.actions.find(item => item.endpoint === "/free/reddit/search" && key(String(item.body.query)) === key(text));
    if (previous && (previous.state !== "queued" || previous.attempts)) continue;
    const next = previous || action("/free/reddit/search", { query: text, limit: 10, postedWithin: job.window }, text);
    next.strategy = "broader"; fallback.push(next);
    if (!job.plan.some(query => key(query.text) === key(text))) job.plan.push({ text, category: "category", priority: 80, source: "basic", strategy: "broader", reason: "Broader audience category after specific searches returned no useful conversations." });
    else job.plan = job.plan.map(query => key(query.text) === key(text) ? { ...query, strategy: "broader" } : query);
  }
  if (!fallback.length) return false;
  // Try the broad category before spending the rest of the budget on narrower variants.
  job.actions = [...job.actions.filter(item => item.state !== "queued" && !fallback.includes(item)), ...fallback, ...job.actions.filter(item => item.state === "queued" && !fallback.includes(item))];
  job.phase = "search"; job.evaluationOffset = undefined;
  discoveryLog("broader_search_scheduled", { job: job.id, queries: fallback.map(item => item.label).join(" | "), calls: job.calls });
  return true;
}

function scheduleCommunityFallback(job: Job): boolean {
  const config = discoveryConfig();
  if (!config.fallbackSearches || usefulPosts(job).length || job.quotaBlocked || (job.blockedUntil || 0) > Date.now() || job.calls >= config.maxCalls) return false;
  if (job.actions.some(item => item.strategy === "community") || !job.actions.some(item => item.strategy === "broader" && item.state === "done")) return false;
  const subreddit = job.product.subreddits?.[0] || job.candidates.find(post => basicRelevance(post, job.product).relevance! >= 25)?.subreddit;
  if (!subreddit || !/^[a-zA-Z0-9_]{2,21}$/.test(subreddit) || job.actions.some(item => item.endpoint === "/free/reddit/subreddit-posts" && item.body.subreddit === subreddit)) return false;
  job.actions.push({ ...action("/free/reddit/subreddit-posts", { subreddit, sort: "top", limit: 10, postedWithin: job.window }, `r/${subreddit}`), strategy: "community" });
  job.phase = "search";
  return true;
}

function endSearchBudget(job: Job) {
  const pending = job.actions.filter(operation => ["queued", "starting", "running", "recovering"].includes(operation.state));
  job.pausedForBudget = pending.length > 0;
  job.stage = "evaluating";
  discoveryLog("search_preview_checkpoint", { job: job.id, pending: pending.length, candidates: job.candidates.length });
}

function completeJob(job: Job, timedOut = false) {
  if (timedOut) {
    endSearchBudget(job);
    const count = job.candidates.filter(post => ["local-ai", "cloudflare-ai"].includes(post.evaluationMode || "")).length;
    if (count < job.candidates.length) job.aiEvaluation = { ...job.aiEvaluation, state: count ? "partial" : "unavailable", evaluated: count, total: job.candidates.length, code: "job_time_budget", reason: `The analysis time budget ended. AI evaluated ${count} of ${job.candidates.length} posts; remaining scores are explicitly labeled basic estimates.` };
  }
  job.stage = "complete";
  const successful = job.actions.some(item => item.endpoint === "/free/reddit/search" && item.state === "done");
  const pending = job.actions.filter(item => ["queued", "starting", "running", "recovering"].includes(item.state));
  if ((job.pausedForBudget || timedOut) && pending.length && (job.continuationCount || 0) < discoveryConfig().continuations) {
    job.status = "paused";
    if (!job.candidates.length) job.aiEvaluation = { state: "pending", evaluated: 0, total: 0, reason: "Waiting for confirmed Reddit search responses. No posts have been scored." };
  } else {
    for (const operation of pending) {
      operation.state = operation.attempts ? "failed" : "skipped";
      operation.failureCode = "preview_limit";
      operation.failureReason = operation.attempts ? "No confirmed result after the allowed preview windows." : "Not submitted within the allowed preview windows.";
      operation.completedAt = Date.now();
    }
    if (pending.length) job.warnings.push("The search could not finish within its allowed previews. Try different search terms.");
    job.status = !successful && !job.candidates.length ? "unavailable" : job.warnings.length || job.quotaBlocked || pending.length ? "partial" : "complete";
  }
  discoveryLog("job_complete", { job: job.id, status: job.status, durationMs: Date.now() - job.createdAt, calls: job.calls, results: publicJob(job).results.posts.length });
}

export async function advanceDiscoveryJob(id: string, provider: RedditProvider = createMonidProvider()): Promise<DiscoveryJobView> {
  const key = jobKey(id);
  const entry = await readState<Job>(key);
  if (!entry) throw new DiscoveryError("This discovery session expired. Start a new search.", 404);
  const job = entry.value;
  if (job.status !== "running" || (job.leaseExpires || 0) > Date.now()) return publicJob(job);
  const lease = randomUUID(); job.lease = lease; job.leaseExpires = Date.now() + 60000;
  if (!await writeState(key, job, entry.version, job.expires)) return getDiscoveryJob(id);
  let version = entry.version + 1;
  const save = async () => {
    if (!await writeState(key, job, version, job.expires)) throw new DiscoveryError("Another request resumed this discovery job. Please refresh its status.", 409);
    version++;
  };
  const config = discoveryConfig();
  const deadlineAt = job.deadlineAt ?? job.createdAt + config.jobTimeout;
  // With no candidates, use the scoring reserve to retrieve already accepted runs.
  // Leaving five seconds still allows a small evaluation or a resumable checkpoint.
  const searchDeadlineAt = job.candidates.length ? job.searchDeadlineAt ?? job.createdAt + Math.min(config.searchBudget, config.jobTimeout - config.evaluationTimeout) : deadlineAt - 5000;
  try {
    if (Date.now() >= deadlineAt - 500) {
      completeJob(job, true);
    } else {
    if (job.stage === "discovering" && Date.now() >= searchDeadlineAt) endSearchBudget(job);
    if (job.stage === "generating") {
      job.plan = await generateQueryPlan(job.product, job.edits, { budgetMs: Math.max(1000, Math.min(10000, searchDeadlineAt - Date.now())) });
      job.actions = selectSearchQueries(job.plan, Math.min(config.maxSearches, config.maxCalls)).map(query => action("/free/reddit/search", { query: query.text, limit: 10, postedWithin: job.window }, query.text));
      job.stage = "discovering";
    } else if (job.stage === "evaluating") {
      let candidates = deduplicatePosts(job.candidates);
      // Evaluate the most promising real discussions first; never discard the rest.
      if (job.evaluationOffset === undefined) {
        const evaluated = candidates.filter(post => ["local-ai", "cloudflare-ai"].includes(post.evaluationMode || ""));
        const pending = candidates.filter(post => !["local-ai", "cloudflare-ai"].includes(post.evaluationMode || "")).sort((a, b) => (basicRelevance(b, job.product).relevance || 0) - (basicRelevance(a, job.product).relevance || 0));
        candidates = [...evaluated, ...pending];
        job.evaluationOffset = evaluated.length;
      }
      const offset = job.evaluationOffset || 0;
      const ai = aiSettings();
      const label = ai.provider === "cloudflare" ? "Cloudflare AI" : "Local AI";
      const batchSize = ai.ready ? 8 : candidates.length;
      const evaluated = await evaluateConversations(candidates.slice(offset, offset + batchSize), job.product, Math.max(1000, Math.min(config.evaluationTimeout, deadlineAt - Date.now() - 500)));
      job.candidates = [...candidates.slice(0, offset), ...evaluated.posts, ...candidates.slice(offset + batchSize)];
      job.evaluationOffset = offset + evaluated.posts.length;
      const count = job.candidates.filter(post => post.evaluationMode === "local-ai" || post.evaluationMode === "cloudflare-ai").length;
      const finished = job.evaluationOffset >= candidates.length || evaluated.status.state === "unavailable";
      job.aiEvaluation = { ...evaluated.status, evaluated: count, total: candidates.length,
        state: !finished ? "pending" : count === candidates.length && count > 0 ? "active" : count ? "partial" : evaluated.status.state,
        reason: !finished ? `${label} has evaluated ${count} of ${candidates.length} posts. Remaining scores are provisional.` : count && count < candidates.length ? `${label} evaluated ${count} of ${candidates.length} posts. Other scores use basic matching. ${evaluated.status.reason}` : count > 0 ? `${label} evaluated ${count} Reddit posts against the business profile.` : evaluated.status.reason,
      };
      if (finished) {
        if (scheduleBroaderSearches(job) || scheduleCommunityFallback(job)) {
          job.stage = "discovering";
          if (Date.now() >= searchDeadlineAt) { job.pausedForBudget = true; completeJob(job); }
        } else completeJob(job);
      }
    } else if (job.stage === "ranking") {
      completeJob(job);
    } else {
      const fail = (operation: Action, reason: string) => {
        operation.state = "failed"; operation.completedAt = Date.now();
        operation.failureReason = operation.failureReason ? `${reason} ${operation.failureReason}` : reason;
        job.warnings.push(`"${operation.label}" ${operation.failureReason} Other searches continued.`);
      };
      const backoff = (attempts: number) => Math.min(config.retryMaxMs, config.retryBaseMs * 2 ** Math.max(0, attempts - 1));
      // A lost worker can leave an accepted POST without its run receipt. Reconcile it read-only.
      for (const operation of job.actions) if (operation.state === "starting") {
        if (provider.recover && operation.startedAt) { operation.state = "recovering"; operation.nextAt = Date.now(); }
        else fail(operation, "was interrupted and could not be confirmed.");
      }
      const due: { operation: Action; mode: "start" | "poll" | "recover" }[] = [];
      let occupied = job.actions.filter(operation => ["running", "recovering"].includes(operation.state)).length;
      for (const operation of job.actions) {
        if (due.length >= config.concurrency) break;
        if (!["queued", "running", "recovering"].includes(operation.state)) continue;
        if (operation.state === "queued" && operation.firstStartedAt && Date.now() - operation.firstStartedAt > config.runTimeout) {
          if (["running", "recovering"].includes(operation.state)) occupied--;
          fail(operation, "exceeded the total query time limit."); continue;
        }
        if (operation.nextAt > Date.now()) continue;
        if (operation.state === "running" || operation.state === "recovering") {
          due.push({ operation, mode: operation.state === "running" ? "poll" : "recover" });
        } else if (operation.state === "queued") {
          if (job.quotaBlocked || job.calls >= config.maxCalls) {
            if (operation.attempts) fail(operation, "could not be retried within the free call budget or quota.");
            else operation.state = "skipped";
            continue;
          }
          if ((job.blockedUntil || 0) > Date.now()) continue;
          // An accepted async run still occupies a provider slot between HTTP requests.
          if (occupied >= config.concurrency) continue;
          operation.state = "starting"; operation.attempts++; operation.startedAt = Date.now();
          operation.firstStartedAt ??= operation.startedAt;
          occupied++; job.calls++; due.push({ operation, mode: "start" });
        }
      }
      await save();
      await Promise.all(due.map(async ({ operation, mode }) => {
        const started = Date.now();
        const log = (event: string, extra: Record<string, string | number | boolean | undefined> = {}) => discoveryLog(event, {
          job: job.id, query: operation.label, provider: provider.id, endpoint: operation.endpoint, mode,
          durationMs: Date.now() - started, retryCount: Math.max(0, operation.attempts - 1),
          httpStatus: operation.httpStatus, providerHttpStatus: operation.providerHttpStatus, ...extra,
        });
        try {
          const saved = mode === "start" ? await readState<ProviderRun>(cacheKey(operation)) : null;
          if (mode === "recover") operation.recoveryAttempts = (operation.recoveryAttempts || 0) + 1;
          const context = { query: operation.label, endpoint: operation.endpoint, retryCount: Math.max(0, operation.attempts - 1), deadlineAt: searchDeadlineAt };
          const run = saved ? { ...saved.value, cached: true } : mode === "poll" ? await provider.poll(operation.runId!, { ...context, retryCount: operation.pollFailures || 0 }) : mode === "recover" ? await provider.recover!({ ...operation, retryCount: operation.recoveryAttempts || 0, deadlineAt: searchDeadlineAt }, operation.startedAt!) : await provider.start({ ...operation, retryCount: context.retryCount, deadlineAt: searchDeadlineAt });
          if (saved) job.calls--;
          if (!run) {
            if ((operation.recoveryAttempts || 0) >= config.recoveryAttempts) fail(operation, "could not be confirmed after losing its response; it was not submitted again.");
            else { operation.state = "recovering"; operation.nextAt = Date.now() + backoff(operation.recoveryAttempts || 1); }
            log("query_recovery_pending", { recoveryAttempts: operation.recoveryAttempts, reason: "submission_not_found" });
            return;
          }
          operation.httpStatus = run.httpStatus; operation.providerHttpStatus = run.providerHttpStatus;
          operation.pollFailures = 0;
          if (run.state === "running") {
            if (operation.firstStartedAt && Date.now() - operation.firstStartedAt > config.runTimeout) { fail(operation, "exceeded the total query time limit."); return; }
            operation.state = "running"; operation.runId = run.runId; operation.nextAt = Date.now() + 2500;
            operation.failureReason = undefined; operation.failureCode = undefined;
            log("query_running");
          } else {
            operation.resultCount = ingest(job, operation, run);
            operation.runId = run.runId || operation.runId;
            operation.state = "done"; operation.completedAt = Date.now(); operation.failureReason = undefined; operation.failureCode = undefined;
            job.warnings = job.warnings.filter(message => !message.startsWith(`"${operation.label}" `));
            // Cache trouble must never turn a completed search into a retried submission.
            if (!saved) await writeState(cacheKey(operation), run, null, Date.now() + config.cacheLifetime).catch(() => log("query_cache_write_failed"));
            log("query_complete", { results: operation.resultCount, cached: Boolean(saved) });
          }
        } catch (error) {
          const status = error instanceof DiscoveryError ? error.status : 503;
          const details = error instanceof DiscoveryError ? error.details : {};
          operation.httpStatus = details.httpStatus; operation.providerHttpStatus = details.providerHttpStatus;
          operation.failureCode = details.code || `http_${status}`;
          operation.failureReason = error instanceof DiscoveryError ? error.message : "The provider request failed.";
          log("query_request_failed", { status, reason: operation.failureCode, retryAfterMs: details.retryAfterMs });
          const retryable = details.retryable ?? [408, 425, 429, 500, 502, 503, 504].includes(status);
          const confirmedFailure = ["provider_error", "run_failed", "provider_rate_limited"].includes(details.code || "");
          if (status === 429) {
            const delay = Math.max(details.retryAfterMs ?? 3600000, backoff(operation.attempts));
            job.blockedUntil = Date.now() + delay;
            const canRetry = confirmedFailure || mode === "start" ? operation.attempts <= config.retries && job.calls < config.maxCalls
              : mode === "poll" ? (operation.pollFailures = (operation.pollFailures || 0) + 1) <= config.retries + 1
              : (operation.recoveryAttempts || 0) < config.recoveryAttempts;
            // A short throttle can be resumed. An exhausted hour/day cannot fit this job.
            if (job.blockedUntil >= Math.min(job.expires, (operation.firstStartedAt || Date.now()) + config.runTimeout)) {
              job.quotaBlocked = true; fail(operation, "was rate limited beyond this search session.");
            } else if (retryable && canRetry) {
              operation.state = confirmedFailure ? "queued" : mode === "poll" ? "running" : mode === "recover" ? "recovering" : "queued";
              if (confirmedFailure) operation.runId = undefined;
              operation.nextAt = job.blockedUntil;
            } else fail(operation, "was rate limited after its allowed retries.");
          } else if (mode === "recover" && !confirmedFailure && (details.uncertainSubmission || retryable)) {
            if ((operation.recoveryAttempts || 0) >= config.recoveryAttempts) fail(operation, "could not be recovered after losing its response; it was not submitted again.");
            else { operation.state = "recovering"; operation.nextAt = Date.now() + Math.max(details.retryAfterMs || 0, backoff(operation.recoveryAttempts || 1)); }
          } else if (mode === "poll" && !confirmedFailure && retryable) {
            operation.pollFailures = (operation.pollFailures || 0) + 1;
            if (operation.pollFailures > config.retries + 1) fail(operation, "could not be retrieved after bounded polling retries.");
            else { operation.state = "running"; operation.nextAt = Date.now() + Math.max(details.retryAfterMs || 0, backoff(operation.pollFailures)); }
          } else if (details.uncertainSubmission) {
            if (provider.recover) { operation.state = "recovering"; operation.nextAt = Date.now() + backoff(1); operation.recoveryAttempts = 0; }
            else fail(operation, "lost its response and could not be confirmed; it was not submitted again.");
          } else if (retryable && operation.attempts <= config.retries && job.calls < config.maxCalls) {
            // Only a confirmed failed execution is safe to submit again.
            operation.state = "queued"; operation.runId = undefined;
            operation.nextAt = Date.now() + Math.max(details.retryAfterMs || 0, backoff(operation.attempts));
          } else fail(operation, status === 504 ? "timed out after its allowed recovery or retries." : "failed after its allowed retries.");
        }
      }));
      scheduleBroaderSearches(job);
      const strong = job.candidates.filter(post => (basicRelevance(post, job.product).relevance || 0) >= 70).length;
      if (!aiSettings().ready && strong >= config.targetResults) for (const operation of job.actions) if (operation.state === "queued" && operation.endpoint === "/free/reddit/search") operation.state = "skipped";
      if (!job.actions.some(item => ["queued", "starting", "running", "recovering"].includes(item.state))) {
        scheduleCommunityFallback(job);
        if (job.phase === "search") { job.phase = "enrich"; if (Date.now() + 8000 < searchDeadlineAt) scheduleEnrichment(job); }
        if (!job.actions.some(item => item.state === "queued")) job.stage = "evaluating";
      }
    }
    if (job.status === "running" && Date.now() >= deadlineAt - 500) completeJob(job, true);
    }
  } catch (error) {
    job.warnings.push(error instanceof DiscoveryError ? error.message : "One discovery stage could not finish. Collected results are preserved.");
    job.stage = "complete"; job.status = job.candidates.length ? "partial" : "unavailable";
    discoveryLog("job_stage_failure", { job: job.id, status: error instanceof DiscoveryError ? error.status : 503 });
  }
  job.lease = undefined; job.leaseExpires = 0;
  await save();
  return publicJob(job);
}
