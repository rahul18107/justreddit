import "server-only";

import { createHash } from "node:crypto";
import {
  DiscoveryError, normalizeHandle, optionalDate, optionalNumber,
  optionalText, record, redditUrl, type CreatorProfile, type RedditPost,
} from "./discovery";
import { createMonidProvider, type FreeEndpoint } from "./reddit-provider";


type CacheEntry = { expires: number; result: Promise<unknown> };
type Counter = { count: number; expires: number };
const state = globalThis as typeof globalThis & {
  paidreplyDiscovery?: {
    cache: Map<string, CacheEntry>;
    limits: Map<string, Counter>;
  };
};
const store = state.paidreplyDiscovery ??= { cache: new Map(), limits: new Map() };

export function consumeLimit(key: string, maximum: number, duration: number) {
  const now = Date.now();
  // These limits and the cache are per server instance. Monid also enforces the workspace quota.
  for (const [id, counter] of store.limits) if (counter.expires <= now) store.limits.delete(id);
  const counter = store.limits.get(key) ?? { count: 0, expires: now + duration };
  if (counter.count >= maximum) throw new DiscoveryError("This preview has reached its request limit. Please try again later.", 429);
  counter.count++;
  store.limits.set(key, counter);
}

export function cached<T>(key: string, duration: number, work: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const existing = store.cache.get(key);
  if (existing && existing.expires > now) return existing.result as Promise<T>;
  for (const [id, entry] of store.cache) if (entry.expires <= now) store.cache.delete(id);
  if (store.cache.size >= 250) store.cache.delete(store.cache.keys().next().value!);
  const result = work().catch(error => { store.cache.delete(key); throw error; });
  store.cache.set(key, { expires: now + duration, result });
  return result;
}

export async function readDiscoveryInput(request: Request, polling = false): Promise<Record<string, unknown>> {
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    throw new DiscoveryError("Please use the preview form on this website.", 403);
  }
  if (!request.headers.get("content-type")?.includes("application/json")) throw new DiscoveryError("Expected a JSON request.", 415);
  const visitor = createHash("sha256").update(request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local").digest("hex");
  consumeLimit(`${polling ? "poll" : "visitor"}:${visitor}`, polling ? 600 : 12, 3600000);
  consumeLimit(polling ? "polls:global" : "requests:global", polling ? 6000 : 240, 3600000);
  const reader = request.body?.getReader();
  if (!reader) throw new DiscoveryError("Enter your details to continue.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) { await reader.cancel(); throw new DiscoveryError("The request is too large.", 413); }
    chunks.push(value);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body;
  } catch { throw new DiscoveryError("Enter valid details to continue."); }
}

export function discoveryResponse(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "3600" } : {}) } });
}

export function discoveryFailure(error: unknown) {
  const status = error instanceof DiscoveryError ? error.status : 503;
  const response = discoveryResponse({ error: error instanceof DiscoveryError ? error.message : "We couldn’t finish this preview. Please try again." }, status);
  if (error instanceof DiscoveryError && error.details.retryAfterMs) response.headers.set("Retry-After", String(Math.ceil(error.details.retryAfterMs / 1000)));
  return response;
}

export async function runFreeMonid(endpoint: FreeEndpoint, body: Record<string, unknown>, transport: typeof fetch = fetch): Promise<unknown> {
  const provider = createMonidProvider(transport);
  const deadline = Date.now() + 50000;
  let run = await provider.start({ endpoint, body });
  while (run.state === "running" && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    run = await provider.poll(run.runId!);
  }
  if (run.state === "running") throw new DiscoveryError("Reddit is still processing this lookup. Please try again shortly.", 504);
  if (run.notFound) throw new DiscoveryError("No public Reddit results were found.", 404);
  return run.output;
}

export async function getCreator(value: unknown): Promise<CreatorProfile> {
  const handle = normalizeHandle(value);
  return cached(`creator:${handle}`, 3600000, async () => {
    const output = record(await runFreeMonid("/free/reddit/user", { handle }));
    if (!optionalText(output.handle)) throw new DiscoveryError("This public Reddit profile could not be found.", 404);
    return {
      handle: optionalText(output.handle, 30)!, displayName: optionalText(output.displayName, 100), bio: optionalText(output.bio),
      // The provider's `followers` field means total karma, not follower count.
      totalKarma: optionalNumber(output.followers), postKarma: optionalNumber(output.postKarma), commentKarma: optionalNumber(output.commentKarma),
      posts: optionalNumber(output.posts), joinedAt: optionalDate(output.joinedAt),
      url: redditUrl(output.url) ?? `https://www.reddit.com/user/${encodeURIComponent(handle)}/`,
    };
  });
}

export function normalizePosts(output: unknown, topic: string): RedditPost[] {
  const posts = Array.isArray(output) ? output : record(output).posts;
  if (!Array.isArray(posts)) throw new DiscoveryError("Reddit returned an unreadable list of posts. Please try again.", 502);
  return posts.flatMap(item => {
    const post = record(item);
    const url = redditUrl(post.url);
    const title = optionalText(post.title, 350);
    if (!url || !title || !new URL(url).pathname.includes("/comments/")) return [];
    const parent = record(Array.isArray(post.crosspost_parent_list) ? post.crosspost_parent_list[0] : post.crosspostParent);
    const parentUrl = redditUrl(post.crosspostParentUrl || parent.url);
    const parentId = optionalText(post.crosspostParentId || post.crosspost_parent || parent.id, 60)?.replace(/^t3_/, "");
    return [{
      id: optionalText(post.id, 50) ?? url, url, title,
      subreddit: optionalText(post.subreddit, 100)?.replace(/^r\//, "") ?? "Reddit",
      author: optionalText(record(post.author).handle, 30), text: optionalText(post.text, 1000),
      score: optionalNumber(post.likes), comments: optionalNumber(post.comments), postedAt: optionalDate(post.postedAt), topics: [topic],
      crosspostParentId: parentId && /^[a-zA-Z0-9]+$/.test(parentId) ? parentId.toLowerCase() : undefined,
      crosspostParentUrl: parentUrl || undefined,
      isLocked: typeof post.locked === "boolean" ? post.locked : undefined,
      isArchived: typeof post.archived === "boolean" ? post.archived : undefined,
      communityRules: Array.isArray(post.subredditRules) ? post.subredditRules.flatMap(value => {
        const text = optionalText(typeof value === "string" ? value : record(value).description, 1000); return text ? [text] : [];
      }).slice(0, 15) : undefined,
    }];
  });
}

