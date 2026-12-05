import Link from "next/link";
import { redirect } from "next/navigation";
import { MarketplaceShell, Notice, Status } from "@/components/MarketplaceShell";
import { PostedForm } from "@/components/PostedForm";
import { currentUser, database, orderBundle } from "@/lib/backend";
import { disclosure, money, type Creator, type Payout, type Placement } from "@/lib/marketplace";

export const metadata = { title: "Creator dashboard · JustReddit", robots: { index: false, follow: false } };
export default async function CreatorDashboard() {
  const user = await currentUser(); if (!user) redirect("/login");
  const [creator] = await database<Creator[]>(`creators?payout_email=eq.${encodeURIComponent(user.email)}&limit=1`);
  if (!creator) return <MarketplaceShell eyebrow="CREATOR DASHBOARD" title="Start with your communities."><Notice>There is no application for this email yet. Sign in with your payout email or send an application.</Notice><Link className="small-button" href="/creators">Apply as a creator →</Link></MarketplaceShell>;
  const [allPlacements, payouts] = await Promise.all([
    database<Placement[]>(`placements?creator_id=eq.${creator.id}&order=created_at.desc`),
    database<Payout[]>(`payouts?creator_id=eq.${creator.id}&order=created_at.desc`),
  ]);
  const bundles = await Promise.all(allPlacements.map(async placement => ({ placement, bundle: await orderBundle(placement.order_id) })));
  const assignments = bundles.filter(({ bundle }) => bundle?.order.paid_at);
  return <MarketplaceShell eyebrow="CREATOR DASHBOARD" title={`Hey, u/${creator.reddit_username}.`} intro="Your assignments and payout history. Every answer stays in your own voice." wide>
    <div className="flex flex-wrap items-center gap-4"><Status value={creator.status} />{creator.founding_number && <span className="text-sm text-muted">Founding terms · 95% of the placement price</span>}</div>
    {creator.status === "applied" && <Notice>Your application is under review. We check your subreddit history and confirm that the sample comments are yours.</Notice>}
    {creator.status === "paused" && <Notice>Your account is paused. New assignments are on hold.</Notice>}
    <section><h2 className="mb-6 font-serif text-3xl">Assigned placements</h2>{!assignments.length ? <Notice>No paid assignments yet. Eligible briefs will appear here after brand approval and payment.</Notice> : <div className="space-y-5">{assignments.map(({ placement: p, bundle }) => {
      const brand = new URL(bundle!.brand.website).hostname;
      return <article className="market-card" key={p.id}><div className="flex flex-wrap justify-between gap-3"><h3 className="font-serif text-3xl">r/{p.subreddit}</h3><Status value={p.status} /></div><p className="mt-4 text-sm">Your payout: {money(p.payout_cents)}{p.status !== "removed" ? " after surviving 48 hours" : " · removed"}</p><p className="mt-4 text-sm leading-7 text-muted">{bundle!.order.brief_sells}<br />Audience: {bundle!.order.brief_buyer}</p><a href={bundle!.brand.website} target="_blank" rel="noopener noreferrer" className="mt-3 block text-sm text-muted underline">Visit {brand} ↗</a><a href={p.thread_url} target="_blank" rel="noopener noreferrer" className="mt-3 block text-sm text-muted underline">Open assigned thread ↗</a><p className="mt-6 text-xs uppercase tracking-widest text-muted">Required first line</p><blockquote className="mt-3 rounded-lg border border-border bg-black p-4 text-sm leading-7">{disclosure(brand)}</blockquote><p className="mt-3 text-xs leading-6 text-muted">Use this only after trying the product. No links. No announcements. One brand per subreddit at a time.</p>{p.status === "assigned" ? <PostedForm id={p.id} brand={brand} /> : p.comment_permalink && <a href={p.comment_permalink} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block text-sm underline">View posted comment ↗</a>}</article>;
    })}</div>}</section>
    <section><h2 className="mb-6 font-serif text-3xl">Payout ledger</h2><div className="mb-5 grid grid-cols-2 gap-4"><div className="market-card"><p className="text-sm text-muted">Owed</p><p className="mt-3 font-serif text-4xl">{money(payouts.filter(p => p.status === "owed").reduce((sum, p) => sum + p.amount_cents, 0))}</p></div><div className="market-card"><p className="text-sm text-muted">Paid</p><p className="mt-3 font-serif text-4xl">{money(payouts.filter(p => p.status === "paid").reduce((sum, p) => sum + p.amount_cents, 0))}</p></div></div>{payouts.length ? <div className="table-scroll"><table className="market-table"><thead><tr><th>Placement</th><th>Amount</th><th>Status</th><th>Paid</th></tr></thead><tbody>{payouts.map(p => <tr key={p.id}><td className="font-mono text-xs">{p.placement_id.slice(0, 8)}</td><td>{money(p.amount_cents)}</td><td>{p.status}</td><td>{p.paid_at ? new Date(p.paid_at).toLocaleDateString("en-US", { timeZone: "UTC" }) : "Pending manual payout"}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted">Payouts become owed after a placement passes its 48-hour review. Transfers are made manually to your {creator.payout_method === "paypal" ? "PayPal" : "Wise"} payout email.</p>}</section>
  </MarketplaceShell>;
}
