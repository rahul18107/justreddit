import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rmdir, stat, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { DiscoveryError } from "./discovery";

export type Stored<T> = { value: T; version: number; expires: number };

export function storeKind() {
  return process.env.DISCOVERY_STORE || (process.env.VERCEL ? "supabase" : "file");
}

function database() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new DiscoveryError("Discovery storage isn’t configured. Please try again later.", 503);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
  });
}

function directory() {
  // Local deployment only; multi-replica/serverless deployments must select Supabase.
  if (process.env.VERCEL) throw new DiscoveryError("Shared discovery storage must be configured for this deployment.", 503);
  return resolve(/* turbopackIgnore: true */ process.env.DISCOVERY_DATA_DIR || ".data/discovery");
}

function filePath(key: string) { return join(directory(), createHash("sha256").update(key).digest("hex") + ".json"); }

export async function withFileLock<T>(key: string, work: () => Promise<T>): Promise<T> {
  await mkdir(directory(), { recursive: true });
  const lock = filePath(key) + ".lock";
  const deadline = Date.now() + 5000;
  while (true) {
    try { await mkdir(lock); break; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const info = await stat(lock).catch(() => null);
      if (info && Date.now() - info.mtimeMs > 60000) { await rmdir(lock).catch(() => {}); continue; }
      if (Date.now() >= deadline) throw new DiscoveryError("Discovery storage is busy. Please try again shortly.", 503);
      await new Promise(resolve => setTimeout(resolve, 30));
    }
  }
  try { return await work(); } finally { await rmdir(lock).catch(() => {}); }
}

async function readLocal<T>(key: string): Promise<Stored<T> | null> {
  try {
    const entry = JSON.parse(await readFile(filePath(key), "utf8")) as Stored<T>;
    if (!entry || !Number.isInteger(entry.version) || !Number.isFinite(entry.expires)) throw new Error("Invalid state");
    return entry.expires > Date.now() ? entry : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new DiscoveryError("Discovery storage couldn’t be read. No provider request was made.", 503);
  }
}

export async function readState<T>(key: string): Promise<Stored<T> | null> {
  if (storeKind() === "file") return readLocal<T>(key);
  if (storeKind() !== "supabase") throw new DiscoveryError("Unknown discovery storage configuration.", 503);
  const { data, error } = await database().from("discovery_state").select("value,version,expires_at").eq("key", key).maybeSingle();
  if (error) throw new DiscoveryError("Discovery storage needs setup. Apply the discovery database migration.", 503);
  return data && Date.parse(data.expires_at) > Date.now() ? { value: data.value as T, version: data.version, expires: Date.parse(data.expires_at) } : null;
}

export async function writeState<T>(key: string, value: T, expected: number | null, expires: number): Promise<boolean> {
  if (storeKind() === "supabase") {
    const { data, error } = await database().rpc("discovery_compare_exchange", { p_key: key, p_value: value, p_expected: expected, p_expires: new Date(expires).toISOString() });
    if (error) throw new DiscoveryError("Discovery storage couldn’t be updated. Please try again later.", 503);
    return data === true;
  }
  if (storeKind() !== "file") throw new DiscoveryError("Unknown discovery storage configuration.", 503);
  return withFileLock(key, async () => {
    const previous = await readLocal<T>(key);
    if ((previous?.version ?? null) !== expected) return false;
    const target = filePath(key);
    const temporary = target + "." + randomUUID() + ".tmp";
    await writeFile(temporary, JSON.stringify({ value, version: (expected ?? 0) + 1, expires }), { mode: 0o600 });
    await rename(temporary, target);
    return true;
  });
}

export async function updateState<T, R>(key: string, initial: () => T, update: (value: T) => R, lifetime: number): Promise<R> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const entry = await readState<T>(key);
    const value = entry?.value ?? initial();
    const result = update(value);
    if (await writeState(key, value, entry?.version ?? null, Date.now() + lifetime)) return result;
  }
  throw new DiscoveryError("Discovery is busy. Please try again shortly.", 503);
}
