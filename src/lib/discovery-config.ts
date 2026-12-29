import "server-only";

function integer(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isFinite(value) ? Math.max(min, Math.min(max, Math.floor(value))) : fallback;
}

export function discoveryConfig() {
  return {
    hourlyLimit: integer("DISCOVERY_HOURLY_LIMIT", 45, 1, 50),
    dailyLimit: integer("DISCOVERY_DAILY_LIMIT", 190, 1, 200),
    allFreeDailyLimit: integer("DISCOVERY_ALL_FREE_DAILY_LIMIT", 290, 1, 300),
    maxCalls: integer("DISCOVERY_MAX_CALLS", 10, 1, 20),
    maxSearches: integer("DISCOVERY_MAX_SEARCHES", 6, 1, 15),
    fallbackSearches: integer("DISCOVERY_FALLBACK_SEARCHES", 2, 0, 3),
    concurrency: integer("DISCOVERY_CONCURRENCY", 2, 1, 2),
    jobTimeout: integer("DISCOVERY_JOB_TIMEOUT_MS", 55000, 20000, 55000),
    searchBudget: integer("DISCOVERY_SEARCH_BUDGET_MS", 35000, 5000, 40000),
    evaluationTimeout: integer("DISCOVERY_AI_EVALUATION_TIMEOUT_MS", 15000, 1000, 20000),
    pollInterval: integer("DISCOVERY_POLL_INTERVAL_MS", 350, 200, 1800),
    continuations: integer("DISCOVERY_MAX_CONTINUATIONS", 2, 0, 3),
    enrichment: process.env.DISCOVERY_ENRICHMENT === "true",
    retries: integer("DISCOVERY_RETRIES", 1, 0, 2),
    retryBaseMs: integer("DISCOVERY_RETRY_BASE_MS", 2000, 1000, 10000),
    retryMaxMs: integer("DISCOVERY_RETRY_MAX_MS", 30000, 1000, 60000),
    runTimeout: integer("DISCOVERY_RUN_TIMEOUT_MS", 180000, 60000, 300000),
    recoveryAttempts: 3,
    targetResults: integer("DISCOVERY_TARGET_RESULTS", 6, 1, 10),
    minRelevance: integer("DISCOVERY_MIN_RELEVANCE", 40, 0, 100),
    minAudienceFit: integer("DISCOVERY_MIN_AUDIENCE_FIT", integer("DISCOVERY_MIN_RELEVANCE", 40, 0, 100), 0, 100),
    requestTimeout: integer("DISCOVERY_REQUEST_TIMEOUT_MS", 25000, 1000, 30000),
    receiptTimeout: integer("DISCOVERY_RECEIPT_TIMEOUT_MS", 10000, 1000, 15000),
    jobLifetime: 15 * 60 * 1000,
    cacheLifetime: 15 * 60 * 1000,
    workspace: process.env.MONID_WORKSPACE_ID || "default",
  };
}

export function discoveryLog(event: string, details: Record<string, string | number | boolean | undefined> = {}) {
  // Only pass explicit diagnostic fields. Never pass keys, raw responses, prompts or post content.
  console.info(JSON.stringify({ component: "reddit-discovery", event, ...details }));
}
