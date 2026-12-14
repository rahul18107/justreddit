import "server-only";

export const CLOUDFLARE_MODELS = {
  "@cf/zai-org/glm-4.7-flash": { inputNeurons: 5500, outputNeurons: 36400 },
  "@cf/ibm-granite/granite-4.0-h-micro": { inputNeurons: 1542, outputNeurons: 10158 },
} as const;
export const DEFAULT_CLOUDFLARE_MODEL = "@cf/zai-org/glm-4.7-flash";

export function aiSettings() {
  const provider = process.env.DISCOVERY_AI_PROVIDER?.trim() || (process.env.CLOUDFLARE_API_TOKEN ? "cloudflare" : "ollama");
  const model = provider === "cloudflare" ? process.env.CLOUDFLARE_AI_MODEL?.trim() || DEFAULT_CLOUDFLARE_MODEL : process.env.OLLAMA_MODEL?.trim() || "";
  const missing: string[] = [];
  if (provider === "cloudflare") {
    if (!process.env.CLOUDFLARE_ACCOUNT_ID?.trim()) missing.push("CLOUDFLARE_ACCOUNT_ID");
    if (!process.env.CLOUDFLARE_API_TOKEN?.trim()) missing.push("CLOUDFLARE_API_TOKEN");
  } else if (provider === "ollama") {
    if (!model) missing.push("OLLAMA_MODEL");
  } else missing.push("DISCOVERY_AI_PROVIDER (cloudflare or ollama)");
  return { provider, model, ready: missing.length === 0, missing };
}

export function aiCacheIdentity() {
  const { provider, model, ready } = aiSettings();
  // No credential values enter caches, logs or browser responses.
  return `${provider}:${model}:${ready ? "configured" : "missing"}:${provider === "cloudflare" ? process.env.CLOUDFLARE_ACCOUNT_ID || "" : process.env.OLLAMA_BASE_URL || "local"}`;
}
