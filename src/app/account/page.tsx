import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { MarketplaceShell, Status } from "@/components/MarketplaceShell";
import { currentUser, database, isAdmin } from "@/lib/backend";
import { money, type Brand, type Order } from "@/lib/marketplace";

export const metadata = { title: "Your account · JustReddit", robots: { index: false, follow: false } };
export default async function AccountPage() {
  const user = await currentUser(); if (!user) redirect("/login");
  const brands = await database<Brand[]>(`brands?email=eq.${encodeURIComponent(user.email)}`);
  const orders = brands.length ? await database<Order[]>(`orders?brand_id=in.(${brands.map(b => b.id).join(",")})&order=created_at.desc`) : [];
  return <MarketplaceShell eyebrow="YOUR ACCOUNT" title="Good to see you." intro={user.email}>
    <div className="flex flex-wrap gap-3"><Link className="small-button" href="/creators/dashboard">Creator dashboard →</Link>{isAdmin(user.email) && <Link className="small-button" href="/admin">Admin →</Link>}<form action={signOut}><button className="small-button">Sign out</button></form></div>
    <h2 className="font-serif text-3xl">Your orders</h2>{orders.length ? orders.map(order => <Link key={order.id} className="market-card flex items-center justify-between gap-5" href={`/orders/${order.id}`}><span>{order.pack_size} placement{order.pack_size > 1 ? "s" : ""} · {money(order.price_cents)}<small className="mt-2 block text-muted">{new Date(order.created_at).toLocaleDateString("en-US")}</small></span><Status value={order.status} /></Link>) : <p className="text-sm text-muted">No orders for this email yet. <Link href="/brands/order" className="text-foreground underline">Start an order</Link>.</p>}
  </MarketplaceShell>;
}
