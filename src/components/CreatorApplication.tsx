"use client";

import { applyCreator } from "@/app/actions";
import { ActionForm } from "./ActionForm";

export function CreatorApplication({ disabled }: { disabled: boolean }) {
  return <ActionForm action={applyCreator} submit="Send application" className="market-card" disabled={disabled}>
    <label>Reddit username<input name="reddit_username" required placeholder="u/yourusername" maxLength={23} autoComplete="username" /></label>
    <div className="grid gap-5 sm:grid-cols-2"><label>Account age (years)<input type="number" name="account_age_years" required min="0" max="30" step="0.1" placeholder="2.5" /></label><label>Total karma<input name="karma" type="number" required min="0" max="2147483647" step="1" placeholder="2500" /></label></div>
    <p className="text-sm leading-6 text-muted">Three communities you genuinely post in, with one of your own comments in each. We manually review the account and authorship.</p>
    {[1, 2, 3].map(n => <fieldset className="grid gap-4 rounded-xl border border-border p-4" key={n}><legend>Community {n}</legend><label>Subreddit<input name={`subreddit_${n}`} required placeholder="r/SaaS" maxLength={24} /></label><label>Your own comment permalink<input type="url" name={`comment_${n}`} required placeholder="https://www.reddit.com/r/…/comments/…/…/…/" maxLength={2048} /></label></fieldset>)}
    <label>Payout email<input type="email" name="payout_email" required maxLength={254} autoComplete="email" /><small>This is also your dashboard sign-in email.</small></label>
    <label>Payout method<select name="payout_method" required defaultValue=""><option value="" disabled>Select a method</option><option value="paypal">PayPal</option><option value="wise">Wise</option></select></label>
    <label className="check-label"><input type="checkbox" name="rules" required />I agree to the creator rules and understand that payout requires the placement to survive 48 hours.</label>
  </ActionForm>;
}
