import "server-only";

import { DiscoveryError } from "./discovery";
import { discoveryConfig } from "./discovery-config";
import { updateState } from "./discovery-store";

type Ledger = { calls: number[]; blockedUntil: number };
export type QuotaUsage = { hour: number; day: number; hourlyLimit: number; dailyLimit: number; resetAt: string };

export async function reserveFreeCall(now = Date.now()): Promise<QuotaUsage> {
  const config = discoveryConfig();
  const result = await updateState(`quota:${config.workspace}`, () => ({ calls: [], blockedUntil: 0 } as Ledger), ledger => {
    ledger.calls = ledger.calls.filter(time => time > now - 86400000);
    const dayStart = new Date(now); dayStart.setUTCHours(0, 0, 0, 0);
    const hour = ledger.calls.filter(time => time > now - 3600000).length;
    const day = ledger.calls.filter(time => time >= dayStart.getTime()).length;
    const dailyLimit = Math.min(config.dailyLimit, config.allFreeDailyLimit);
    const blocked = ledger.blockedUntil > now || hour >= config.hourlyLimit || day >= dailyLimit;
    if (!blocked) ledger.calls.push(now);
    const nextHour = hour >= config.hourlyLimit ? Math.min(...ledger.calls.filter(time => time > now - 3600000)) + 3600000 : now;
    const nextDay = day >= dailyLimit ? dayStart.getTime() + 86400000 : now;
    return {
      blocked, retryAfterMs: Math.max(1000, ledger.blockedUntil - now, nextHour - now, nextDay - now),
      usage: { hour: hour + (blocked ? 0 : 1), day: day + (blocked ? 0 : 1), hourlyLimit: config.hourlyLimit, dailyLimit, resetAt: new Date(dayStart.getTime() + 86400000).toISOString() },
    };
  }, 2 * 86400000);
  if (result.blocked) throw new DiscoveryError("The free Reddit quota has been reached. Collected results are preserved; try again after the limit resets.", 429, { code: "quota_limit", retryable: true, retryAfterMs: result.retryAfterMs });
  return result.usage;
}

export async function blockFreeCalls(retryAfterSeconds = 3600) {
  await updateState(`quota:${discoveryConfig().workspace}`, () => ({ calls: [], blockedUntil: 0 } as Ledger), ledger => {
    ledger.blockedUntil = Math.max(ledger.blockedUntil, Date.now() + Math.max(1, retryAfterSeconds) * 1000);
  }, 2 * 86400000);
}
