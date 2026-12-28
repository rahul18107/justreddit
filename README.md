# PaidReply

A Next.js landing page for disclosed Reddit placements.

This repository contains the landing page, live Reddit discovery previews, and
a Supabase-backed waitlist form.
Pricing, payment terms, and product mockups are display-only landing-page content;
there is no checkout or payment processing. Optional Google sign-in verifies
an email for the waitlist; it does not provide an account dashboard.

## Production preview

Run `npm run build`, then `npm run start`. Open http://localhost:3000.
The production server does not include the Next.js development overlay.
Use `npm run dev` only when actively developing.

SEO metadata, canonical-domain configuration, search-console verification and
read-only validation are documented in [docs/seo.md](docs/seo.md). Placement
button and loading measurements are in
[docs/page-load-performance.md](docs/page-load-performance.md).

For the complete file inventory, `robots.txt`, `sitemap.xml`, optional AI
reference files (`llms.txt`, `llms-full.txt`) and deployment steps, see the
[SEO/AEO checklist](docs/seo-aeo-checklist.md).

## Launch details

Launch dates, staffed subreddits, and pack prices belong in `src/lib/launch.ts`.
Starter is $50 for two placements; the pack of five is $100.

## Vercel deployment

Use the Next.js framework preset, install with `npm ci`, and build with
`npm run build`. Keep the default `.next` output directory. Configure the
Supabase environment variables below before accepting real signups.

The `/account`, `/login`, `/orders`, and payment API
routes are absent. Terms, privacy, and refunds pages are linked from the footer.

## Waitlist

1. Create a Supabase project and run
   `supabase/migrations/202612070001_waitlist.sql` in its SQL Editor (or apply
   it with the Supabase CLI). It creates `public.waitlist_entries` with RLS
   enabled and no access for anonymous or signed-in browser clients.
2. Configure the root `.env` file. Set `SUPABASE_URL` and
   `SUPABASE_SECRET_KEY` from the project's Connect/API Keys settings.
   Use a server secret API key (`sb_secret_...`); a legacy service-role key
   also works. Never expose this key with a `NEXT_PUBLIC_` prefix.
3. Set `NEXT_PUBLIC_SITE_URL` to your public site origin in production.
4. Restart the development server, or rebuild and redeploy production.

The form sends email and role (`brand` or `creator`) to `POST /api/waitlist`.
The server validates and normalizes the email and inserts the entry through
Supabase. The table also records signup source and creation time. A unique
constraint on `(email, role)` makes repeated signups harmless and allows one
email to join in both roles. The API never returns stored emails or a list of
signups. There is a body-size limit, origin check, and honeypot; these are not
a replacement for deployment-level rate limiting if automated abuse occurs.

The form only reports success after a successful database write. Missing
configuration or a database failure shows a retry message. It does not send
an automatic email. Previous local-storage signups are not automatically
uploaded. Inspect `waitlist_entries` in the Supabase Table Editor to see entries.

## Reddit discovery previews

The landing page links to separate brand and creator tools. Brands can enter a
domain or full website URL, review their structured product profile, and discover
Reddit conversations through a diverse query plan and resumable search jobs.
Audience Conversation Discovery includes sharing, recommendations, discoveries,
showcases, workflows and comparisons. Separate audience fit and participation
opportunity scores keep brand mentions and buyer intent distinct. The existing
design is retained, with category, audience-fit, opportunity and recency filters.
See [the audience discovery guide and live validation](docs/audience-conversation-discovery.md).

Set the server-only `MONID_API_KEY`. Only the five dedicated free Reddit tools
are allowed; there are no automatic paid fallbacks. Cloudflare Workers AI can
understand websites, review the extracted facts, plan queries and evaluate posts
from local development or Vercel. Fill `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_API_TOKEN` in `.env`, with `DISCOVERY_AI_PROVIDER=cloudflare`.
The default model is `@cf/zai-org/glm-4.7-flash`; keep the Workers Free plan for
a hard stop at the provider's free allowance. A conservative shared daily app
budget is also enforced. Optional local Ollama remains available by selecting
`DISCOVERY_AI_PROVIDER=ollama`; missing or failed AI is explicitly labeled.
Run `npm run check:ai` for provider diagnostics (one small Cloudflare inference
when credentials are configured, or a local Ollama availability check). AI is shown
as active only after valid inference; missing configuration and inference
failures are displayed with their cause. Search results retain successful posts
and show per-query success, failure, empty-result and retry status.

Local jobs, caches and quota reservations persist under `.data/discovery`.
For serverless or multiple replicas, apply
`supabase/migrations/202612120001_discovery.sql` and set
`DISCOVERY_STORE=supabase`. Vercel requires the shared store. Defaults cap each
job at 10 submissions and the workspace at 45/hour and 190/day, with atomic
reservations and no in-memory fallback if durable quota storage fails.

See [the discovery architecture and setup guide](docs/reddit-discovery.md) for
root causes, exact inspected schemas, configuration, free-provider investigation,
call estimates, local AI setup, tests and remaining limitations.
See [the live audience-query validation report](docs/reddit-query-validation.md)
for the captured TryMacApps, Supabase and Awwwards plans and the Monid 404 fix.

## Optional Google signup and branding

Leave `GOOGLE_AUTH_ENABLED=false` until branding and provider setup are ready.
The button is visible in the site's dark theme and shows a coming-soon note
while disabled. Enabling it requires all Supabase keys and a
rebuild/redeploy because the landing page is prerendered.

1. In Google Auth Platform, configure Branding with **PaidReply**, your logo,
   support email, homepage, and live `/privacy` and `/terms` URLs. Use a square
   PNG/JPG/BMP logo, ideally 120 × 120 pixels and under 1 MB. The existing logo
   is prepared at `public/images/paidreply-google-consent.png`. Verify ownership
   of your site domain. Configure Audience for testing or public production.
2. For an external production app, submit the app's branding for Google
   verification so its name/logo can be displayed to all users. This is an
   external review; adding a logo to this repository cannot complete it.
3. Create a Web application OAuth client. Its authorized redirect URI is the
   **Supabase Google provider callback URL**, usually
   `https://<project-ref>.supabase.co/auth/v1/callback`. Copy the exact URL from
   Supabase. Configure only `openid`, email, and profile scopes.
4. Add the Google Client ID and Client Secret to Supabase Authentication →
   Sign In / Providers → Google. Google secrets belong there, not in this repo.
5. In Supabase URL Configuration, set the Site URL and allow your site's
   `/auth/callback` URL, plus `http://localhost:3000/auth/callback` for development.
   The app callback and Google's Supabase callback are different URLs.
6. Set `SUPABASE_PUBLISHABLE_KEY` and `GOOGLE_AUTH_ENABLED=true`, then rebuild.
   Try the flow in Testing with an allowed test user before public launch.

Google branding controls the name/logo on its consent screen. The default
Supabase project hostname can still appear during sign-in. To brand that
hostname too, configure a Supabase custom auth domain such as `auth.yourdomain.com`,
use it as `SUPABASE_URL`, and update the Google authorized callback URI.
Check current Supabase custom-domain availability/pricing before enabling it.

The chosen role is stored briefly in an HttpOnly cookie. The callback exchanges
the authorization code using PKCE, reads the verified email from Supabase Auth,
and saves the waitlist entry. It then clears the auth session. Cancellations or
failed writes return to the form with an error. There is no ongoing app login.

References: [Supabase Google Auth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google),
[Google OAuth branding](https://support.google.com/cloud/answer/15549049?hl=en).

## Validation

Run `npm run lint`, `npm run build`, `npm run test:discovery`, then
`npm run test:waitlist`.
The API tests launch the production build against an isolated mock Supabase
endpoint. They check input validation, normalized emails, duplicate signup
requests, roles, failed writes, and disabled/cancelled Google flows. A real
project is still required to verify the SQL permissions and complete Google OAuth.

## Motion graphic

The hero uses `public/videos/paidreply-storyboard.mp4` and its matching poster.
`scripts/render-explainer.py` is the legacy explainer generator; its output is
no longer used by the landing page.
