import { MarketplaceShell, Notice } from "@/components/MarketplaceShell";
import { ActionForm } from "@/components/ActionForm";
import { requestSignIn } from "@/app/actions";
import { configured } from "@/lib/backend";

export const metadata = { title: "Email sign-in · JustReddit", robots: { index: false, follow: false } };
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <MarketplaceShell eyebrow="WELCOME BACK" title="One link. You're in." intro="Use your order email or creator payout email. We'll send you a secure sign-in link. No passwords.">
    {error && <Notice>This sign-in link could not be verified or has expired. Request a new one below.</Notice>}
    {!configured() && <Notice>Email sign-in is being connected. Please check back shortly.</Notice>}
    <ActionForm action={requestSignIn} submit="Email me a sign-in link" className="market-card" disabled={!configured()}><label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label></ActionForm>
  </MarketplaceShell>;
}
