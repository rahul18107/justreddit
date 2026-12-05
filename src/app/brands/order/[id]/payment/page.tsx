import Link from "next/link";
import { MarketplaceShell, Notice } from "@/components/MarketplaceShell";
import { ActionForm } from "@/components/ActionForm";
import { startPayment } from "@/app/actions";
import { canAccessOrder, configured, orderBundle } from "@/lib/backend";
import { money } from "@/lib/marketplace";

export const metadata = { title: "Review payment · JustReddit", robots: { index: false, follow: false } };
export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = configured() ? await orderBundle(id).catch(() => null) : null;
  if (!bundle || !(await canAccessOrder(bundle.order, bundle.brand))) return <MarketplaceShell eyebrow="PAYMENT" title="Sign in to continue."><Link className="small-button" href="/login">Email sign-in →</Link></MarketplaceShell>;
  const { order, brand } = bundle;
  return <MarketplaceShell eyebrow="03 / PAYMENT" title="A clear brief. A clear price.">
    <section className="market-card"><p className="text-muted">{new URL(brand.website).hostname}</p><h2 className="mt-5 font-serif text-5xl">{money(order.price_cents)}</h2><p className="mt-4 text-sm text-muted">{order.pack_size} disclosed placement{order.pack_size > 1 ? "s" : ""} · {money(order.price_cents / order.pack_size)} each</p><p className="mt-6 border-t border-border pt-6 text-sm leading-7 text-muted">Full refund of the placement price for any comment removed within 48 hours. No guaranteed upvotes or sales. Payment covers only the threads you approved.</p></section>
    {order.status === "awaiting_payment" ? <ActionForm action={startPayment} submit={`Pay ${money(order.price_cents)} securely`} disabled={!process.env.STRIPE_SECRET_KEY}><input type="hidden" name="order_id" value={id} /><p className="text-sm text-muted">Payment is handled by Stripe. JustReddit does not store your card details.</p></ActionForm> : <Notice>{order.paid_at ? "Payment received. Your placements are in progress." : "Approve your staffed thread candidates before paying."}</Notice>}
    {!process.env.STRIPE_SECRET_KEY && <Notice>Payments are being connected. Your order is saved; nothing has been charged.</Notice>}
    <Link className="inline-block text-sm text-muted underline" href={`/brands/order/${id}`}>Back to order</Link>
  </MarketplaceShell>;
}
