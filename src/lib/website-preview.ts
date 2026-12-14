import "server-only";

import { cached } from "./discovery-server";
import { normalizeWebsite, scrapeWebsite } from "./website-scraper";
import { createHash } from "node:crypto";
import { basicQueryPlan, generateQueryPlan, understandProduct } from "./discovery-planner";
import { selectSearchQueries } from "./discovery-engine";
import { readState, writeState } from "./discovery-store";
import type { WebsitePreview } from "./discovery";
import { aiCacheIdentity } from "./discovery-ai-config";
import { discoveryLog } from "./discovery-config";

export function getWebsitePreview(value: unknown) {
  const url = normalizeWebsite(value).href;
  const key = `website:audience-ecosystem-v15:${createHash("sha256").update(url + aiCacheIdentity()).digest("hex")}`;
  return cached(key, 30000, async () => {
    const started = Date.now();
    const saved = await readState<WebsitePreview>(key);
    if (saved) { discoveryLog("website_preview_cache_hit", { durationMs: Date.now() - started }); return saved.value; }
    const preview = await scrapeWebsite(url);
    discoveryLog("website_crawl_complete", { durationMs: Date.now() - started, pages: preview.pages.length });
    preview.product = await understandProduct(preview.product);
    preview.name = preview.product.name;
    preview.description = preview.product.description || preview.description;
    const remaining = 45000 - (Date.now() - started);
    preview.product.queryPlan = remaining >= 2000 ? await generateQueryPlan(preview.product, [], { budgetMs: Math.min(15000, remaining) }) : basicQueryPlan(preview.product);
    preview.topics = selectSearchQueries(preview.product.queryPlan, 3).map(query => query.text);
    // Allow time to review and confirm without crawling and running three AI calls again.
    // Degraded analysis remains short-lived; model/config changes also change the cache key.
    await writeState(key, preview, null, Date.now() + (preview.product.aiUnderstanding?.state !== "active" || preview.product.queryPlanMode !== "ai" ? 300000 : 3600000));
    discoveryLog("website_preview_complete", { durationMs: Date.now() - started, queryMode: preview.product.queryPlanMode });
    return preview;
  });
}
