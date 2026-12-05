/** Shared product rules. All money is stored as integer USD cents. */
export const FOUNDING_CREATOR_SHARE_BPS = 9500;
export const FOUNDING_CREATOR_LIMIT = 50;
export const DISCLOSURE_TEMPLATE = "What follows is a paid partnership with [brand]. I use them, here's what I can tell you:";
export const PACKS = [
  { size: 1, name: "Single", priceCents: 2500 },
  { size: 5, name: "Pack", priceCents: 10000 },
] as const;

export function money(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
}

export function placementCost(value = process.env.PLACEMENT_COST_CENTS) {
  const cost = value === undefined || value === "" ? 0 : Number(value);
  if (!Number.isSafeInteger(cost) || cost < 0) throw new Error("PLACEMENT_COST_CENTS must be a nonnegative integer.");
  return cost;
}

export function packAvailable(pack: { priceCents: number; size: number }, cost = placementCost()) {
  return pack.priceCents >= pack.size * Math.max(cost, payoutFloor(pack.priceCents, pack.size));
}

export function payoutFloor(priceCents: number, size: number) {
  return Math.ceil(priceCents * FOUNDING_CREATOR_SHARE_BPS / (size * 10000));
}

export function disclosure(brand: string) {
  return DISCLOSURE_TEMPLATE.replace("[brand]", brand.replace(/[\r\n]/g, " "));
}

export function website(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Enter a full website URL, including https://."); }
  if (!["https:", "http:"].includes(url.protocol) || !url.hostname.includes(".") || url.username || url.password || url.href.length > 2048) throw new Error("Enter a valid public website URL.");
  return url.href;
}

export function emailAddress(value: string) {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  return email;
}

export function subreddit(value: string) {
  const sub = value.trim().replace(/^r\//i, "").toLowerCase();
  if (!/^[a-z0-9_]{2,21}$/.test(sub)) throw new Error("Enter a subreddit name, such as r/SaaS.");
  return sub;
}

export function redditUrl(value: string, sub?: string, comment = false) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Enter a full Reddit permalink."); }
  const match = url.pathname.match(/^\/r\/([a-z0-9_]+)\/comments\/([a-z0-9]+)\/[^/]*(?:\/([a-z0-9]+))?\/?$/i);
  if (url.protocol !== "https:" || !["www.reddit.com", "reddit.com", "old.reddit.com"].includes(url.hostname) || url.port || url.username || url.password || !match || (sub && match[1].toLowerCase() !== subreddit(sub)) || (comment && !match[3])) throw new Error("Use a Reddit permalink in the specified subreddit" + (comment ? " pointing to a comment." : "."));
  url.search = ""; url.hash = "";
  return url.href;
}

export function sameThread(thread: string, comment: string) {
  const key = (value: string) => new URL(value).pathname.match(/^\/r\/([^/]+)\/comments\/([^/]+)/i)?.slice(1).join("/").toLowerCase();
  return Boolean(key(thread) && key(thread) === key(comment));
}

export function validateComment(text: string, brand: string) {
  if (text.split(/\r?\n/)[0] !== disclosure(brand)) throw new Error("The first line must exactly match the assignment disclosure.");
  if (text.trim().length < disclosure(brand).length + 30) throw new Error("Add your own answer after the disclosure.");
  if (/https?:\/\/|www\.|\[[^\]]*\]\s*\(|\b[a-z0-9-]+\.(?:com|io|app|org|net|co|ai|dev)\b/i.test(text)) throw new Error("The first comment cannot contain links.");
}

export const placementNext: Record<string, string> = {
  queued: "We are confirming a creator with history in this subreddit.",
  assigned: "Your creator will write and post a disclosed answer.",
  live: "We will check the comment at 48 hours.",
  survived_48h: "The 48-hour check is complete. Creator payout is owed.",
  removed: "The creator receives $0. A full placement refund is being processed.",
};

export type Creator = { id: string; reddit_username: string; account_age_years: number; karma: number; subreddits: string[]; sample_comment_urls: string[]; payout_email: string; payout_method: string; founding_number: number | null; status: "applied" | "approved" | "paused"; created_at: string };
export type Brand = { id: string; website: string; email: string };
export type Order = { id: string; brand_id: string; pack_size: number; price_cents: number; payout_floor_cents: number; placement_cost_cents: number; brief_sells: string; brief_buyer: string; requested_subreddits: string[]; status: string; paid_at: string | null; magic_token: string; stripe_session_id: string | null; stripe_payment_intent: string | null; created_at: string };
export type Candidate = { id: string; order_id: string; subreddit: string; thread_url: string; approved: boolean; creator_id: string | null; created_at: string };
export type Placement = { id: string; order_id: string; subreddit: string; thread_url: string; creator_id: string; status: string; comment_permalink: string | null; comment_text: string | null; posted_at: string | null; checked_at: string | null; payout_cents: number; refund_status: string; refund_id: string | null; created_at: string };
export type Payout = { id: string; creator_id: string; placement_id: string; amount_cents: number; status: "owed" | "paid"; paid_at: string | null; created_at: string };
