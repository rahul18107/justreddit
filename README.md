# PaidReply

A Next.js landing page for disclosed Reddit placements.

This repository contains the landing page and a Supabase-backed waitlist form.
Pricing, payment terms, and product mockups are display-only landing-page content;
there is no checkout or payment processing. Optional Google sign-in verifies
an email for the waitlist; it does not provide an account dashboard.

## Production preview

Run `npm run build`, then `npm run start`. Open http://localhost:3000.
The production server does not include the Next.js development overlay.
Use `npm run dev` only when actively developing.

## Launch details

Launch dates, staffed subreddits, and pack prices belong in `src/lib/launch.ts`.
Starter is $50 for two placements; the pack of five is $100.

## Vercel deployment

Use the Next.js framework preset, install with `npm ci`, and build with
`npm run build`. Keep the default `.next` output directory. Configure the
Supabase environment variables below before accepting real signups.

The `/account`, `/login`, `/brands`, `/creators`, `/orders`, and payment API
routes are absent. Terms, privacy, and refunds pages are linked from the footer.

## Waitlist

1. Create a Supabase project and run
   `supabase/migrations/202612070001_waitlist.sql` in its SQL Editor (or apply
   it with the Supabase CLI). It creates `public.waitlist_entries` with RLS
   enabled and no access for anonymous or signed-in browser clients.
2. Copy `.env.example` to `.env.local`. Set `SUPABASE_URL` and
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

Run `npm run lint`, `npm run build`, then `npm run test:waitlist`.
The API tests launch the production build against an isolated mock Supabase
endpoint. They check input validation, normalized emails, duplicate signup
requests, roles, failed writes, and disabled/cancelled Google flows. A real
project is still required to verify the SQL permissions and complete Google OAuth.

## Motion graphic

`python scripts/render-explainer.py` regenerates the local MP4 and poster.
Requires Pillow, FFmpeg, and the Windows fonts specified in the renderer.
