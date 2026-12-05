"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authApi, database, hashToken, requireAdmin, requireOrder, requireUser, rpc, siteUrl, validId } from "@/lib/backend";
import { disclosure, emailAddress, PACKS, packAvailable, placementCost, redditUrl, sameThread, subreddit, validateComment, website, type Creator, type Order, type Placement } from "@/lib/marketplace";
import { stripe } from "@/lib/payments";

export type ActionState = { message: string; ok?: boolean };
function field(form: FormData, name: string, max = 500) {
  const value = String(form.get(name) || "").trim();
  if (!value || value.length > max) throw new Error(`Please complete ${name.replaceAll("_", " ")} (${max} characters maximum).`);
  return value;
}
function errorState(error: unknown): ActionState { return { message: error instanceof Error ? error.message : "Something went wrong. Please try again." }; }
async function limit(action: string, subject: string, max = 5) {
  if (!(await rpc<boolean>("consume_limit", { p_subject: hashToken(`${action}:${subject}`), p_max: max, p_seconds: 3600 }))) throw new Error("Too many attempts. Please try again in an hour.");
}
async function publicLimit(action: string, email: string) {
  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-vercel-forwarded-for") || requestHeaders.get("x-forwarded-for")?.split(",")[0] || "local";
  await limit(`${action}:ip`, ip, 15);
  await limit(action, email);
}

export async function submitOrder(_: ActionState, form: FormData): Promise<ActionState> {
  let id: string;
  try {
    const url = website(field(form, "website", 2048));
    const email = emailAddress(field(form, "email", 254));
    const pack = PACKS.find(pack => pack.size === Number(form.get("pack_size")));
    if (!pack || !packAvailable(pack)) throw new Error("This pack is currently unavailable.");
    const sells = field(form, "what_you_sell", 240); const buyer = field(form, "who_buys_it", 240);
    const selected = form.get("subreddit_mode") === "choose" ? [...new Set(form.getAll("subreddits").map(v => subreddit(String(v))))] : [];
    if (form.get("subreddit_mode") === "choose" && !selected.length) throw new Error("Select a subreddit or choose 'You pick for me'.");
    if (selected.length > 10) throw new Error("Choose at most 10 subreddits.");
    await publicLimit("order", email);
    const token = randomBytes(32).toString("hex");
    id = await rpc<string>("create_brand_order", { p_website: url, p_email: email, p_size: pack.size, p_sells: sells, p_buyer: buyer, p_subreddits: selected, p_token: hashToken(token), p_cost: placementCost() });
    (await cookies()).set(`jr_order_${id}`, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: `/brands/order/${id}`, maxAge: 60 * 60 * 24 * 7 });
  } catch (error) { return errorState(error); }
  redirect(`/brands/order/${id}`);
}

export async function applyCreator(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const username = field(form, "reddit_username", 23).replace(/^u\//i, "");
    if (!/^[a-z0-9_-]{3,20}$/i.test(username)) throw new Error("Enter your Reddit username without a profile URL.");
    const age = Number(field(form, "account_age_years", 6)); const karma = Number(field(form, "karma", 12));
    if (!Number.isFinite(age) || age < 0 || age > 30 || !Number.isSafeInteger(karma) || karma < 0 || karma > 2147483647) throw new Error("Enter a valid account age and total karma.");
    const subs = [1, 2, 3].map(n => subreddit(field(form, `subreddit_${n}`, 24)));
    if (new Set(subs).size !== 3) throw new Error("List three different subreddits where you genuinely post.");
    const samples = subs.map((sub, i) => redditUrl(field(form, `comment_${i + 1}`, 2048), sub, true));
    const email = emailAddress(field(form, "payout_email", 254)); const method = field(form, "payout_method", 20);
    if (!["paypal", "wise"].includes(method) || form.get("rules") !== "on") throw new Error("Choose a payout method and accept the creator rules.");
    await publicLimit("application", email);
    const existing = await database<Creator[]>(`creators?or=(payout_email.eq.${encodeURIComponent(email)},reddit_username.ilike.${encodeURIComponent(username.replaceAll("_", "\\_"))})&select=id`);
    if (existing.length) throw new Error("An application already exists for this email or username. Sign in to view its status.");
    await database("creators", { method: "POST", body: JSON.stringify({ reddit_username: username, account_age_years: age, karma, subreddits: subs, sample_comment_urls: samples, payout_email: email, payout_method: method }) });
    return { ok: true, message: "Application received. We'll review your account history and samples. Use your payout email to sign in and check your status." };
  } catch (error) { return errorState(error); }
}

export async function requestSignIn(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const email = emailAddress(field(form, "email", 254));
    await publicLimit("signin", email);
    await authApi(`otp?redirect_to=${encodeURIComponent(`${siteUrl()}/auth/confirm`)}`, { email, create_user: true });
    return { ok: true, message: "Check your email for a secure sign-in link. It expires after one hour. You can close this page." };
  } catch (error) { return errorState(error); }
}

export async function signOut() { (await cookies()).delete("jr_session"); redirect("/"); }

export async function approveOrder(_: ActionState, form: FormData): Promise<ActionState> {
  let id: string;
  try {
    id = validId(field(form, "order_id", 36));
    await requireOrder(id);
    const candidates = form.getAll("candidates").map(v => validId(String(v)));
    await rpc("approve_order", { p_order: id, p_candidates: candidates });
  } catch (error) { return errorState(error); }
  redirect(`/brands/order/${id}/payment`);
}

type Session = { id: string; url: string; status: string; expires_at: number };
export async function startPayment(_: ActionState, form: FormData): Promise<ActionState> {
  let paymentUrl: string;
  try {
    const id = validId(field(form, "order_id", 36));
    const { order, brand } = await requireOrder(id);
    if (order.status !== "awaiting_payment") throw new Error("Approve your staffed threads before paying, or check your existing payment status.");
    if (!packAvailable({ size: order.pack_size, priceCents: order.price_cents }, Math.max(placementCost(), order.placement_cost_cents))) throw new Error("This order is blocked by the margin guard. Nothing has been charged.");
    await limit("checkout", id, 20);
    const placements = await database<Placement[]>(`placements?order_id=eq.${id}`);
    if (placements.length !== order.pack_size || placements.some(p => p.status !== "assigned")) throw new Error("Every placement must have a staffed, approved thread before payment.");
    let session: Session | undefined;
    if (order.stripe_session_id) {
      session = await stripe<Session>(`checkout/sessions/${encodeURIComponent(order.stripe_session_id)}`);
      if (session.status === "complete") throw new Error("Payment received. We are waiting for secure confirmation. Refresh your order shortly.");
    }
    if (!session || session.status === "expired") {
      const generation = order.stripe_session_id || "initial";
      session = await stripe<Session>("checkout/sessions", {
        mode: "payment", customer_email: brand.email, client_reference_id: id,
        "metadata[order_id]": id, "payment_intent_data[metadata][order_id]": id,
        "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][unit_amount]": String(order.price_cents),
        "line_items[0][price_data][product_data][name]": `JustReddit · ${order.pack_size} disclosed placement${order.pack_size > 1 ? "s" : ""}`,
        "line_items[0][quantity]": "1", "payment_method_types[0]": "card",
        success_url: `${siteUrl()}/brands/order/${id}?payment=received`, cancel_url: `${siteUrl()}/brands/order/${id}/payment`,
      }, `checkout-${id}-${generation}`);
      await database(`orders?id=eq.${id}&status=eq.awaiting_payment`, { method: "PATCH", body: JSON.stringify({ stripe_session_id: session.id }) });
    }
    if (!session.url || new URL(session.url).hostname !== "checkout.stripe.com") throw new Error("Unable to open secure checkout.");
    paymentUrl = session.url;
  } catch (error) { return errorState(error); }
  redirect(paymentUrl);
}

export async function markPosted(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const user = await requireUser(); const id = validId(field(form, "placement_id", 36));
    const [p] = await database<Placement[]>(`placements?id=eq.${id}&limit=1`);
    if (!p) throw new Error("Placement not found.");
    const [creator] = await database<Creator[]>(`creators?id=eq.${p.creator_id}&limit=1`);
    const admin = (await import("@/lib/backend")).isAdmin(user.email);
    if (!admin && creator.payout_email !== user.email) throw new Error("This placement is not assigned to you.");
    const { brand } = await requireOrderForCreator(p.order_id);
    const permalink = redditUrl(field(form, "comment_permalink", 2048), p.subreddit, true);
    if (!sameThread(p.thread_url, permalink)) throw new Error("The comment must be in the assigned thread.");
    const text = field(form, "comment_text", 10000);
    validateComment(text, new URL(brand.website).hostname);
    if (form.get("firsthand") !== "on") throw new Error("Confirm you used the product and followed the assignment rules.");
    await rpc("mark_posted", { p_id: id, p_permalink: permalink, p_text: text, p_actor: user.email });
    revalidatePath("/creators/dashboard"); revalidatePath("/admin"); revalidatePath(`/orders/${p.order_id}`);
    return { ok: true, message: "Marked as posted. Your 48-hour check starts now." };
  } catch (error) { return errorState(error); }
}

async function requireOrderForCreator(id: string) {
  const { orderBundle } = await import("@/lib/backend");
  const bundle = await orderBundle(id); if (!bundle) throw new Error("Order not found."); return bundle;
}

async function refundPlacement(p: Placement, actor: string) {
  const [order] = await database<Order[]>(`orders?id=eq.${p.order_id}&limit=1`);
  if (!order.stripe_payment_intent) throw new Error("No verified payment is attached to this order.");
  const amount = order.price_cents / order.pack_size;
  const refund = await stripe<{ id: string; status: string }>("refunds", { payment_intent: order.stripe_payment_intent, amount: String(amount), "metadata[placement_id]": p.id }, `refund-${p.id}`);
  if (refund.status !== "succeeded") throw new Error("The refund is pending at the payment provider. Retry after it has settled; the creator payout remains zero.");
  await rpc("record_refund", { p_id: p.id, p_refund: refund.id, p_actor: actor });
}

export async function adminAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const actor = await requireAdmin(); const action = field(form, "action", 30);
    const id = validId(field(form, "id", 36));
    if (action === "approve_creator") await rpc("approve_creator", { p_id: id });
    else if (action === "pause_creator") {
      const active = await database<Placement[]>(`placements?creator_id=eq.${id}&status=in.(queued,assigned,live)&select=id`);
      if (active.length) throw new Error("Finish active assignments before pausing this creator.");
      await database(`creators?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ status: "paused" }) });
    } else if (action === "add_candidate") {
      const sub = subreddit(field(form, "subreddit", 24)); const url = redditUrl(field(form, "thread_url", 2048), sub);
      const creator = String(form.get("creator_id") || "");
      await rpc("add_candidate", { p_order: id, p_subreddit: sub, p_url: url, p_creator: creator ? validId(creator) : null });
    } else if (action === "delete_candidate") {
      await rpc("delete_candidate", { p_id: id });
    } else if (action === "check_survived" || action === "check_removed" || action === "retry_refund") {
      const [p] = await database<Placement[]>(`placements?id=eq.${id}&limit=1`);
      if (!p) throw new Error("Placement not found.");
      if (action !== "retry_refund") {
        if (form.get("verified") !== "on") throw new Error("Confirm that you manually checked the live comment, disclosure, and removal timing.");
        await rpc("check_placement", { p_id: id, p_removed: action === "check_removed", p_actor: actor.email });
      }
      if (action === "check_removed" || (action === "retry_refund" && p.refund_status === "pending")) await refundPlacement(p, actor.email);
    } else if (action === "record_refund") {
      const [p] = await database<Placement[]>(`placements?id=eq.${id}&limit=1`);
      if (!p || p.status !== "removed") throw new Error("Only removed placements can be refunded.");
      const refundId = field(form, "refund_id", 100);
      if (!/^re_[a-zA-Z0-9]+$/.test(refundId)) throw new Error("Enter a Stripe refund ID.");
      const refund = await stripe<{ id: string; status: string; amount: number; payment_intent: string }>(`refunds/${encodeURIComponent(refundId)}`);
      const [order] = await database<Order[]>(`orders?id=eq.${p.order_id}&limit=1`);
      if (refund.status !== "succeeded" || refund.amount !== order.price_cents / order.pack_size || refund.payment_intent !== order.stripe_payment_intent) throw new Error("That refund does not match the placement payment and amount.");
      await rpc("record_refund", { p_id: id, p_refund: refund.id, p_actor: actor.email });
    } else if (action === "payout_paid") {
      const reference = field(form, "payment_reference", 200);
      await rpc("record_payout", { p_id: id, p_reference: reference, p_actor: actor.email });
    } else if (action === "set_status") {
      const status = field(form, "status", 30);
      if (!["in_progress", "complete"].includes(status)) throw new Error("Choose a supported status.");
      await rpc("set_order_status", { p_id: id, p_status: status });
    } else throw new Error("Unknown admin action.");
    await database("events", { method: "POST", body: JSON.stringify({ type: `admin.${action}`, payload: { record_id: id, actor: actor.email } }) });
    revalidatePath("/admin"); revalidatePath("/creators/dashboard"); revalidatePath("/brands/order/[id]", "page"); revalidatePath("/orders/[id]", "page");
    return { ok: true, message: "Saved." };
  } catch (error) { return errorState(error); }
}
