// Provider diagnostics. Cloudflare verification makes one small, budgeted inference.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

if (process.env.DISCOVERY_AI_PROVIDER === "cloudflare" || !process.env.DISCOVERY_AI_PROVIDER && process.env.CLOUDFLARE_API_TOKEN) {
  // Load the real server adapter so diagnostics exercise its exact guards and budget.
  const nativeRequire = createRequire(import.meta.url);
  const loaded = new Map();
  const load = name => {
    if (loaded.has(name)) return loaded.get(name).exports;
    const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
    const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const compiledModule = { exports: {} }; loaded.set(name, compiledModule);
    const require = id => id === "server-only" ? {} : id.startsWith("./") ? load(id.slice(2)) : nativeRequire(id);
    new Function("require", "module", "exports", output)(require, compiledModule, compiledModule.exports);
    return compiledModule.exports;
  };
  process.env.DISCOVERY_AI_MAX_OUTPUT_TOKENS = "256";
  let status;
  const result = await load("discovery-ai").localJson("Return exactly the JSON object {\"ok\":true}.", {}, { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] }, undefined, 10000, { task: "configuration_check", onStatus: value => { status = value; } });
  if (result?.ok === true) { console.log(`Cloudflare inference verified with ${status.model}.`); process.exitCode = 0; }
  else { console.error(status?.message || "Cloudflare returned no valid inference result."); process.exitCode = 1; }
} else {

// Ollama diagnostics do not download models or make inference calls.
const model = process.env.OLLAMA_MODEL;
let base;
try { base = new URL(process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434"); }
catch { console.error("OLLAMA_BASE_URL is not a valid URL."); process.exit(1); }
if (!["http:", "https:"].includes(base.protocol) || base.username || base.password ||
  !(/^(localhost|127\.0\.0\.1|\[::1\])$/.test(base.hostname) || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(base.hostname))) {
  console.error("Only a local or private Ollama server is allowed."); process.exit(1);
}
if (!model) console.error("Missing configuration: OLLAMA_MODEL is not set.");
if (model && /(?:[:\-]cloud)\b/i.test(model)) { console.error("The configured model is a cloud model. Choose a downloaded local model."); process.exit(1); }
try {
  const response = await fetch(new URL("/api/tags", base), { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}.`);
  const data = await response.json();
  const models = (data.models || []).map(item => item.name).filter(name => typeof name === "string");
  console.log(JSON.stringify({ server: "reachable", configuredModel: model || null, installedModels: models }));
  if (!model) { console.error("Set OLLAMA_MODEL to an installed model in .env, then restart the app."); process.exitCode = 1; }
  else if (!models.some(name => name === model || name === `${model}:latest`)) { console.error("The configured model is not installed. Download it in Ollama or select an installed model."); process.exitCode = 1; }
  else console.log("Local model is installed and reachable. Successful inference is still required before the app labels scores AI evaluated.");
} catch (error) {
  console.error(error instanceof Error && error.message.startsWith("Ollama returned") ? error.message : "No Ollama server responded at OLLAMA_BASE_URL (default http://127.0.0.1:11434). Start Ollama and install a local model.");
  process.exitCode = 1;
}

}
