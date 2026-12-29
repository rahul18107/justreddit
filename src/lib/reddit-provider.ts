import "server-only";

import { DiscoveryError, optionalNumber, record } from "./discovery";
import { discoveryConfig, discoveryLog } from "./discovery-config";
import { blockFreeCalls, reserveFreeCall } from "./discovery-quota";
import { readState, writeState } from "./discovery-store";

export const FREE_REDDIT_ENDPOINTS = ["/free/reddit/search", "/free/reddit/subreddit-posts", "/free/reddit/post", "/free/reddit/comments", "/free/reddit/user"] as const;
export type FreeEndpoint = typeof FREE_REDDIT_ENDPOINTS[number];
type ProviderContext = { endpoint?: string; query?: string; retryCount?: number; deadlineAt?: number };
export type ProviderAction = { endpoint: FreeEndpoint; body: Record<string, unknown>; retryCount?: number; deadlineAt?: number };
export type ProviderRun = {
  state: "running" | "complete"; runId?: string; output?: unknown; notFound?: boolean; cached?: boolean;
  httpStatus?: number; providerHttpStatus?: number;
};

export interface RedditProvider {
  id: string;
  start(action: ProviderAction): Promise<ProviderRun>;
  poll(runId: string, context?: ProviderContext): Promise<ProviderRun>;
  recover?(action: ProviderAction, submittedAt: number): Promise<ProviderRun | null>;
}

export function retryAfterMs(value: unknown, now = Date.now()): number | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const seconds = Number(value);
  if (String(value).trim() && Number.isFinite(seconds)) return seconds >= 0 ? Math.max(1000, seconds * 1000) : undefined;
  const date = Date.parse(String(value));
  return Number.isFinite(date) ? Math.max(1000, date - now) : undefined;
}

async function responseJson(response: Response): Promise<Record<string, unknown>> {
  const reader = response.body?.getReader();
  if (!reader) throw new DiscoveryError("The Reddit provider returned an empty response.", 502, { code: "empty_response", retryable: true });
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 2_000_000) { await reader.cancel(); throw new DiscoveryError("The Reddit response was too large.", 502, { code: "oversized_response", retryable: false }); }
    chunks.push(value);
  }
  try { return record(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
  catch { throw new DiscoveryError("The Reddit provider returned unreadable data.", 502, { code: "invalid_response", retryable: true }); }
}

// Monid receipts are ULIDs; a Reddit post ID, endpoint name or "undefined" is not a run ID.
const validRunId = (id: unknown): id is string => typeof id === "string" && /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(id);
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return "{" + Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",") + "}";
  return JSON.stringify(value);
}

export function createMonidProvider(transport: typeof fetch = fetch): RedditProvider {
  async function call(path: string, body?: unknown, context: ProviderContext = {}) {
    const key = process.env.MONID_API_KEY;
    if (!key) throw new DiscoveryError("Reddit discovery needs MONID_API_KEY on the server.", 503, { code: "missing_api_key", retryable: false });
    const started = Date.now();
    let response: Response | undefined;
    try {
      const remaining = (context.deadlineAt ?? Infinity) - Date.now();
      if (remaining <= 0) throw new DiscoveryError("The search time budget has ended.", 504, { code: "search_deadline", retryable: false });
      response = await transport(`https://api.monid.ai/v1/${path}`, {
        method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}), redirect: "error",
        signal: AbortSignal.timeout(Math.max(1, Math.min(remaining, path === "run" ? discoveryConfig().requestTimeout : path === "inspect" ? Math.min(8000, discoveryConfig().requestTimeout) : discoveryConfig().receiptTimeout))), cache: "no-store",
      });
      const retry = retryAfterMs(response.headers.get("retry-after"));
      if (response.status === 429) {
        await response.body?.cancel();
        await blockFreeCalls((retry ?? 60000) / 1000);
        throw new DiscoveryError("Monid temporarily rate limited the free Reddit API. Collected results are preserved.", 429, { code: "rate_limited", retryable: true, retryAfterMs: retry ?? 60000, httpStatus: 429 });
      }
      if (!response.ok && response.status !== 404) {
        await response.body?.cancel();
        throw new DiscoveryError(`Monid returned HTTP ${response.status}. Collected results are preserved.`, response.status, {
          code: "gateway_http_error", retryable: [408, 425, 500, 502, 503, 504].includes(response.status),
          httpStatus: response.status, retryAfterMs: retry, uncertainSubmission: path === "run" && response.status >= 500,
        });
      }
      const data = await responseJson(response);
      const resultCount = Array.isArray(record(data.output).posts) ? (record(data.output).posts as unknown[]).length : optionalNumber(data.resultCount);
      discoveryLog("provider_response", { provider: "monid-free-reddit", operation: path.startsWith("runs") ? "poll_or_recover" : path, ...context, durationMs: Date.now() - started, httpStatus: response.status, providerHttpStatus: optionalNumber(record(data.providerResponse).httpStatus) ?? undefined, results: resultCount ?? undefined });
      if (response.status === 404) {
        // Synchronous /run can return HTTP 404 WITH a completed execution envelope.
        // It means a completed empty search, not a missing /runs/:id receipt.
        const completedNoMatch = data.status === "COMPLETED" && record(data.providerResponse).httpStatus === 404 && data.provider === "sft" &&
          (!context.endpoint || data.endpoint === context.endpoint);
        if (!completedNoMatch) throw new DiscoveryError(path.startsWith("runs/") ? "The Monid run reference is missing or expired; it will not be polled again." : "Monid could not find the selected free endpoint.", 404, { code: path.startsWith("runs/") ? "run_not_found" : "endpoint_not_found", retryable: false, httpStatus: 404 });
      }
      return { data, httpStatus: response.status };
    } catch (error) {
      const timeout = error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name);
      const failure = error instanceof DiscoveryError ? error : new DiscoveryError(timeout ? "The Monid request exceeded its time limit." : "The connection to Monid failed.", timeout ? 504 : 502, { code: timeout ? "request_timeout" : "network_error", retryable: true });
      if (response) failure.details.httpStatus = response.status;
      // An accepted POST may outlive its connection. Recover its receipt rather than replaying it.
      if (path === "run" && failure.details.code !== "search_deadline" && (!response || response.ok)) failure.details.uncertainSubmission = true;
      discoveryLog("provider_request_failed", { provider: "monid-free-reddit", ...context, operation: path.startsWith("runs") ? "poll_or_recover" : path, durationMs: Date.now() - started, httpStatus: response?.status, reason: failure.details.code, retryAfterMs: failure.details.retryAfterMs, uncertainSubmission: failure.details.uncertainSubmission });
      throw failure;
    }
  }

  async function normalize(data: Record<string, unknown>, httpStatus: number, context: ProviderContext = {}): Promise<ProviderRun> {
    if (data.provider && data.provider !== "sft" || context.endpoint && data.endpoint && data.endpoint !== context.endpoint ||
      context.query && record(record(data.input).body).query && record(record(data.input).body).query !== context.query) {
      throw new DiscoveryError("The Monid receipt does not match this Reddit request; it will not be reused.", 502, { code: "run_reference_mismatch", retryable: false, httpStatus });
    }
    const providerStatus = optionalNumber(record(data.providerResponse).httpStatus);
    const responseHeaders = record(record(data.providerResponse).headers);
    const retry = retryAfterMs(responseHeaders["retry-after"] ?? responseHeaders["Retry-After"]);
    if (providerStatus === 429) {
      await blockFreeCalls((retry ?? 60000) / 1000);
      throw new DiscoveryError("The free Reddit provider is rate limited. Collected results are preserved.", 429, { code: "provider_rate_limited", retryable: true, retryAfterMs: retry ?? 60000, httpStatus, providerHttpStatus: 429 });
    }
    if (providerStatus === 404) return { state: "complete", notFound: true, runId: validRunId(data.runId) ? data.runId : undefined, output: { posts: [], comments: [] }, httpStatus, providerHttpStatus: 404 };
    if (["READY", "RUNNING", "PENDING", "QUEUED"].includes(String(data.status))) {
      if (!validRunId(data.runId)) throw new DiscoveryError("Monid accepted the request but returned an invalid run receipt. Its submission will be reconciled without a duplicate execution.", 502, { code: "invalid_run_reference", retryable: false, uncertainSubmission: true, httpStatus });
      return { state: "running", runId: data.runId, httpStatus, providerHttpStatus: providerStatus ?? undefined };
    }
    if (data.status !== "COMPLETED" || (providerStatus ?? 200) >= 400 || data.output === undefined || data.output === null) {
      const status = providerStatus && providerStatus >= 400 ? providerStatus : 503;
      throw new DiscoveryError(`The Reddit provider could not finish the request${providerStatus ? ` (HTTP ${providerStatus})` : ""}.`, status, { code: data.status === "FAILED" ? "run_failed" : "provider_error", retryable: [408, 425, 500, 502, 503, 504].includes(status), retryAfterMs: retry, httpStatus, providerHttpStatus: providerStatus ?? undefined });
    }
    return { state: "complete", runId: validRunId(data.runId) ? data.runId : undefined, output: data.output, httpStatus, providerHttpStatus: providerStatus ?? 200 };
  }

  return {
    id: "monid-free-reddit",
    async start(action) {
      if (!(FREE_REDDIT_ENDPOINTS as readonly string[]).includes(action.endpoint)) throw new DiscoveryError("Only dedicated free Reddit endpoints are supported.");
      const priceKey = `free-price:${action.endpoint}`;
      const context = { endpoint: action.endpoint, query: typeof action.body.query === "string" ? action.body.query : undefined, retryCount: action.retryCount || 0, deadlineAt: action.deadlineAt };
      if (!await readState(priceKey)) {
        const { data: inspection } = await call("inspect", { provider: "sft", endpoint: action.endpoint }, context);
        const price = record(inspection.price);
        const amount = typeof price.amount === "number" ? price.amount : record(price.amount).value;
        const flat = typeof price.flatFee === "object" ? record(price.flatFee).value : price.flatFee;
        if (amount !== 0 || (flat !== undefined && flat !== null && flat !== 0)) throw new DiscoveryError("The selected Reddit endpoint is not confirmed free. Execution was stopped.", 503, { code: "not_free", retryable: false });
        await writeState(priceKey, { free: true }, null, Date.now() + 900000);
      }
      if (context.deadlineAt !== undefined && Date.now() >= context.deadlineAt) throw new DiscoveryError("The search time budget has ended before submission.", 504, { code: "search_deadline", retryable: false });
      const usage = await reserveFreeCall();
      discoveryLog("provider_submit", { provider: "monid-free-reddit", ...context, hour: usage.hour, day: usage.day });
      const { data, httpStatus } = await call("run", { provider: "sft", endpoint: action.endpoint, input: { body: action.body } }, context);
      return normalize(data, httpStatus, context);
    },
    async poll(runId, context) {
      if (!validRunId(runId)) throw new DiscoveryError("Invalid Monid run receipt; no polling request was sent.", 400, { code: "invalid_run_reference", retryable: false });
      const { data, httpStatus } = await call(`runs/${encodeURIComponent(runId)}`, undefined, context);
      if (data.runId && data.runId !== runId) throw new DiscoveryError("The Monid receipt does not match the requested run.", 502, { code: "run_reference_mismatch", retryable: false, httpStatus });
      return normalize(data, httpStatus, context);
    },
    async recover(action, submittedAt) {
      // Exact parameters and a narrow time window prevent confusing unrelated runs.
      const context = { endpoint: action.endpoint, query: typeof action.body.query === "string" ? action.body.query : undefined, retryCount: action.retryCount || 0, deadlineAt: action.deadlineAt };
      const { data } = await call("runs?limit=30", undefined, context);
      const items = Array.isArray(data.items) ? data.items.map(record) : [];
      const matches = items.filter(item => item.provider === "sft" && item.endpoint === action.endpoint && validRunId(item.runId) &&
        Date.parse(String(item.createdAt)) >= submittedAt - 5000 && Date.parse(String(item.createdAt)) <= submittedAt + discoveryConfig().requestTimeout + 10000)
        .sort((a, b) => Math.abs(Date.parse(String(a.createdAt)) - submittedAt) - Math.abs(Date.parse(String(b.createdAt)) - submittedAt));
      let receiptFailure: unknown;
      for (const item of matches.slice(0, 3)) {
        let receipt;
        try {
          receipt = await call(`runs/${item.runId}`, undefined, context);
        } catch (error) {
          // Nearby submissions may belong to another concurrent query. A slow or
          // expired receipt must not prevent reading this query's completed run.
          if (!(error instanceof DiscoveryError) || (!error.details.retryable && error.details.code !== "run_not_found") || error.status === 429) throw error;
          receiptFailure = error;
          continue;
        }
        const { data: detail, httpStatus } = receipt;
        if (detail.runId !== item.runId) throw new DiscoveryError("The Monid receipt does not match the requested run.", 502, { code: "run_reference_mismatch", retryable: false, httpStatus });
        if (detail.provider === "sft" && detail.endpoint === action.endpoint && canonical(record(detail.input).body ?? detail.input) === canonical(action.body)) {
          discoveryLog("provider_submission_recovered", { provider: "monid-free-reddit", endpoint: action.endpoint, query: typeof action.body.query === "string" ? action.body.query : undefined, state: String(detail.status), httpStatus, providerHttpStatus: optionalNumber(record(detail.providerResponse).httpStatus) ?? undefined });
          return normalize(detail, httpStatus, context);
        }
      }
      if (receiptFailure) throw receiptFailure;
      return null;
    },
  };
}
