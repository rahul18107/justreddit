import { MarketplaceShell, Notice } from "@/components/MarketplaceShell";
import { OrderForm } from "@/components/OrderForm";
import { configured, database } from "@/lib/backend";
import { PACKS, packAvailable } from "@/lib/marketplace";

export const metadata = { title: "Start your order · JustReddit" };
export default async function OrderPage() {
  let staffed: string[] = [];
  if (configured()) {
    try { staffed = [...new Set((await database<{ subreddit: string }[]>("subreddit_creators?select=subreddit,creators!inner(status)&creators.status=eq.approved&tier=eq.founding")).map(row => row.subreddit))]; } catch { /* Free text preferences remain available during an outage. */ }
  }
  return <MarketplaceShell eyebrow="01 / YOUR BRIEF" title="Start with your website." intro="We'll send proposed subreddits and live threads within 24 hours. Nothing is charged until you approve.">
    {!configured() && <Notice>Ordering is being connected. Please check back shortly; this form cannot accept an order yet.</Notice>}
    <OrderForm staffed={staffed} packs={PACKS.map(pack => ({ ...pack, available: configured() && packAvailable(pack) }))} />
  </MarketplaceShell>;
}
