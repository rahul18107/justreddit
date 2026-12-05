import Link from "next/link";
import { MarketplaceShell, Notice } from "@/components/MarketplaceShell";
import { CreatorApplication } from "@/components/CreatorApplication";
import { configured } from "@/lib/backend";

export const metadata = { title: "Get paid to answer · JustReddit" };
export default function CreatorsPage() {
  return <MarketplaceShell eyebrow="FOR CREATORS" title="Your history. Your voice." intro="The first 50 approved creators keep 95% of each placement's price. Apply with the communities you already contribute to." wide>
    <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]"><div className="space-y-6"><section className="market-card"><span className="eyebrow mono">FOUNDING CREATOR TERMS</span><p className="font-serif text-7xl">95<span className="text-4xl">%</span></p><p className="mt-4 text-sm leading-7 text-muted">Your share of the placement price after it stays live for 48 hours. The exact amount is shown on every assignment before you post. This founding rate is reserved for the first 50 approved creators.</p><p className="mt-4 text-sm leading-7 text-muted">Payment is for a delivered placement. We do not share a brand’s sales revenue.</p></section>
    <section className="market-card"><h2 className="font-serif text-3xl">The rules</h2><ol className="rule-list"><li>Disclose the paid partnership every time, on the first line.</li><li>Answer existing threads only.</li><li>Never post announcements.</li><li>No link in the first comment.</li><li>One brand per subreddit at a time.</li><li>Use your own account, words, and real product experience.</li><li>A removal within 48 hours means no payout for that placement.</li></ol></section><Link href="/creators/dashboard" className="inline-block text-sm text-muted underline underline-offset-4">Already applied? Open your dashboard →</Link></div>
    <div>{!configured() && <div className="mb-6"><Notice>Applications are being connected. Please check back shortly; submissions are currently unavailable.</Notice></div>}<CreatorApplication disabled={!configured()} /></div></div>
  </MarketplaceShell>;
}
