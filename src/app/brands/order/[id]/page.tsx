import Link from "next/link";
import { MarketplaceShell, Notice, Status } from "@/components/MarketplaceShell";
import { ActionForm } from "@/components/ActionForm";
import { approveOrder } from "@/app/actions";
import { canAccessOrder, configured, database, orderBundle } from "@/lib/backend";
import { money, type Candidate } from "@/lib/marketplace";

export const metadata = { title: "Your proposed threads · JustReddit", robots: { index: false, follow: false } };
export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = configured() ? await orderBundle(id).catch(() => null) : null;
  if (!bundle || !(await canAccessOrder(bundle.order, bundle.brand))) return <MarketplaceShell eyebrow="YOUR ORDER" title="Open your order securely."><Notice>Sign in with your order email to view this proposal.</Notice><Link href="/login" className="small-button">Email sign-in →</Link></MarketplaceShell>;
  const { order, brand } = bundle;
  const candidates = await database<Candidate[]>(`order_subreddits?order_id=eq.${id}&order=created_at.asc`);
  return <MarketplaceShell eyebrow="02 / THREAD APPROVAL" title="The right conversation starts here." intro={`${new URL(brand.website).hostname} · ${order.pack_size} placement${order.pack_size > 1 ? "s" : ""} · ${money(order.price_cents)}`}>
    <Status value={order.status} /><section className="market-card space-y-3"><h2 className="font-serif text-2xl">Your brief</h2><p className="text-sm text-muted">{order.brief_sells}</p><p className="text-sm text-muted">For: {order.brief_buyer}</p><p className="text-sm text-muted">Preferences: {order.requested_subreddits.length ? order.requested_subreddits.map(s => `r/${s}`).join(", ") : "You pick for me"}</p></section>
    {order.status === "brief_received" ? candidates.length ? <ActionForm action={approveOrder} submit={`Approve ${order.pack_size === 1 ? "thread" : "threads"} & review payment`}>
      <input type="hidden" name="order_id" value={id} /><p className="text-sm leading-7 text-muted">Select exactly {order.pack_size} thread{order.pack_size > 1 ? "s" : ""}. Only candidates with a confirmed creator can be approved. Nothing is charged by this step.</p>
      {candidates.map(candidate => <div className="market-card" key={candidate.id}><label className="check-label"><input type="checkbox" name="candidates" value={candidate.id} disabled={!candidate.creator_id} /><span><strong className="text-foreground">r/{candidate.subreddit}</strong><small>{candidate.creator_id ? "Creator confirmed in this subreddit" : "We are confirming an eligible creator"}</small></span></label><a className="mt-4 block break-all text-sm text-muted underline underline-offset-4" target="_blank" rel="noopener noreferrer" href={candidate.thread_url}>Read the proposed thread ↗</a></div>)}
    </ActionForm> : <Notice>We&apos;ll send these within 24 hours, and nothing is charged until you approve. Check back here or sign in with your order email.</Notice> : <><div className="space-y-3">{candidates.filter(c => c.approved).map(candidate => <div className="market-card" key={candidate.id}><p>r/{candidate.subreddit}</p><a href={candidate.thread_url} target="_blank" rel="noopener noreferrer" className="mt-2 block text-sm text-muted underline">Approved thread ↗</a></div>)}</div>{order.status === "awaiting_payment" ? <Link href={`/brands/order/${id}/payment`} className="pricing-cta">Review payment →</Link> : <><Notice>Your payment status is shown above. Your dashboard tracks each placement through its 48-hour check.</Notice><Link href={`/orders/${id}`} className="pricing-cta">Open order dashboard →</Link></>}</>}
    <p className="text-xs leading-6 text-muted">This browser can open the proposal for seven days after submission. For access from another device, <Link href="/login" className="underline">sign in with your order email</Link>.</p>
  </MarketplaceShell>;
}
