// Explicit diagnostic harness for the real server pipeline; never injects fixtures
// into the app. Synthetic evaluation cases are clearly separate from Reddit data.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
import { audienceScenarios } from "./fixtures/audience-conversations.mjs";

const nativeRequire = createRequire(import.meta.url);
const loaded = new Map();
function load(name) {
  if (loaded.has(name)) return loaded.get(name).exports;
  const source = readFileSync(resolve("src/lib", `${name}.ts`), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiled = { exports: {} }; loaded.set(name, compiled);
  const require = id => id === "server-only" ? {} : id.startsWith("./") ? load(id.slice(2)) : nativeRequire(id);
  new Function("require", "module", "exports", output)(require, compiled, compiled.exports);
  return compiled.exports;
}

const sites = process.argv.slice(2);
if (!sites.length) throw new Error("Provide public website URLs. This uses the configured free AI allowance.");
const directory = resolve(".data/audience-validation"); mkdirSync(directory, { recursive: true });
for (const website of sites) {
  const started = Date.now();
  const saved = process.env.AUDIENCE_CHECK_SAVED === "1" ? JSON.parse(readFileSync(resolve(directory, `${new URL(website).hostname.replace(/^www\./, "")}.json`), "utf8")) : null;
  const preview = saved ? { url: saved.website, product: saved.product, pages: saved.pages } : await load("website-preview").getWebsitePreview(website);
  const product = preview.product;
  const selected = load("discovery-engine").selectSearchQueries(product.queryPlan || [], 6);
  const scenario = audienceScenarios.find(item => item.domain === product.domain);
  const report = { website: preview.url, product, pages: preview.pages, selectedQueries: selected, durationMs: Date.now() - started };
  writeFileSync(resolve(directory, `${product.domain}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ website: preview.url, planning: product.queryPlanMode, ecosystem: product.audienceDiscovery, queries: product.queryPlan, selectedQueries: selected }));
  if (process.env.AUDIENCE_CHECK_REDDIT === "1") {
    const engine = load("discovery-engine");
    let job = await engine.createDiscoveryJob(product, [], "this-month");
    for (let step = 0; step < 120 && job.status === "running"; step++) {
      job = await engine.advanceDiscoveryJob(job.jobId);
      report.discoveryRun = job;
      writeFileSync(resolve(directory, `${product.domain}-reddit.json`), JSON.stringify(report, null, 2));
      console.log(JSON.stringify({ event: "live_job", durationMs: Date.now() - started, stage: job.stage, status: job.status, succeeded: job.results.queriesSucceeded, failed: job.results.queriesFailed, posts: job.results.posts.length, ai: job.results.aiEvaluation.state }));
      if (job.status === "running") await new Promise(done => setTimeout(done, job.nextPollMs));
    }
    if (job.status === "running") throw new Error("Diagnostic step limit reached; the persisted job can be resumed without duplicate submissions.");
    continue;
  }
  if (scenario) {
    const fixtures = scenario.positive.map((title, index) => ({ id: `synthetic_${index}`, title, url: "https://www.reddit.com/", subreddit: "not-a-live-source", author: null, text: null, score: null, comments: null, postedAt: null, topics: [] }));
    report.syntheticEvaluation = await load("discovery-relevance").evaluateConversations(fixtures, product);
    writeFileSync(resolve(directory, `${product.domain}.json`), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ website: preview.url, syntheticEvaluation: report.syntheticEvaluation }));
  }
}
