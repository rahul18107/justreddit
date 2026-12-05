import Link from "next/link";
import { MarketplaceShell, Notice, Status } from "@/components/MarketplaceShell";
import { canAccessOrder, configured, database, orderBundle } from "@/lib/backend";
import { money, placementNext, type Creator, type Placement } from "@/lib/marketplace";

export const metadata = { title: "Placement dashboard · JustReddit", robots: { index: false, follow: false } };
function timestamp(value: string | null) { return value ? new Date(value).toLocaleString("en-US", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" }) + " UTC" : "—"; }
export default async function BrandDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = configured() ? await orderBundle(id).catch(() => null) : null;
  if (!bundle || !(await canAccessOrder(bundle.order, bundle.brand, true))) return <MarketplaceShell eyebrow="ORDER DASHBOARD" title="Your dashboard, by email."><Notice>Sign in with the email used for this order. Your private placement details are only visible after email verification.</Notice><Link href="/login" className="pricing-cta">Send me a sign-in link →</Link></MarketplaceShell>;
  const { order, brand } = bundle;
  const placements = await database<Placement[]>(`placements?order_id=eq.${id}&order=created_at.asc`);
  const creators = placements.length ? await database<Pick<Creator, "id" | "reddit_username">[]>(`creators?id=in.(${[...new Set(placements.map(p => p.creator_id))].join(",")})&select=id,reddit_username`) : [];
  return <MarketplaceShell eyebrow="YOUR ORDER / LIVE STATUS" title="Every placement, in view." intro={`${new URL(brand.website).hostname} · ${money(order.price_cents)} · all timestamps UTC`} wide>
    <Status value={order.status} />
    {!order.paid_at && <Link href={`/brands/order/${id}`} className="small-button">Review proposal & payment →</Link>}
    {!placements.length ? <Notice>We&apos;re reviewing your brief. Proposed subreddits and live threads will appear within 24 hours.</Notice> : placements.map(p => <article className="market-card" key={p.id}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-3xl">r/{p.subreddit}</h2><Status value={p.status === "assigned" ? "creator_assigned" : p.status === "removed" && p.refund_status === "refunded" ? "removed_refunded" : p.status} /></div><div className="mt-5 grid gap-5 text-sm sm:grid-cols-2"><div className="space-y-3"><p className="text-muted">Creator: <span className="text-foreground">u/{creators.find(c => c.id === p.creator_id)?.reddit_username || "Assigned"}</span></p><a href={p.thread_url} className="block text-muted underline" target="_blank" rel="noopener noreferrer">Open original thread ↗</a>{p.comment_permalink && <a href={p.comment_permalink} className="block text-foreground underline" target="_blank" rel="noopener noreferrer">View live comment ↗</a>}</div><dl className="space-y-2 text-muted"><div><dt className="inline">Assigned: </dt><dd className="inline">{timestamp(p.created_at)}</dd></div><div><dt className="inline">Posted: </dt><dd className="inline">{timestamp(p.posted_at)}</dd></div><div><dt className="inline">Checked: </dt><dd className="inline">{timestamp(p.checked_at)}</dd></div></dl></div><p className="mt-6 border-t border-border pt-4 text-sm text-muted">{p.refund_status === "refunded" ? `The full ${money(order.price_cents / order.pack_size)} placement price has been refunded.` : !order.paid_at ? "Next: complete payment before the creator can post." : placementNext[p.status]}</p></article>)}
    <p className="text-xs text-muted">Status changes appear when you refresh. The 48-hour review is performed manually.</p>
  </MarketplaceShell>;
}
