# JustReddit

A Next.js landing page for disclosed Reddit placements.

This repository contains only the landing page and its local waitlist form.
Pricing, payment terms, and product mockups are display-only landing-page content;
there is no checkout, payment processing, account system, or database backend.

## Production preview

Run `npm run build`, then `npm run start`. Open http://localhost:3000.
The production server does not include the Next.js development overlay.
Use `npm run dev` only when actively developing.

## Launch details

Launch dates, staffed subreddits, and pack prices belong in `src/lib/launch.ts`.
Starter is $50 for two placements; the pack of five is $100.

## Vercel deployment

Use the Next.js framework preset, install with `npm ci`, and build with
`npm run build`. Keep the default `.next` output directory. This landing page
does not require Stripe or Supabase environment variables.

The `/account`, `/login`, `/brands`, `/creators`, `/orders`, authentication,
and payment API routes are intentionally absent. Do not restore those routes
when preparing a deployment. Terms, privacy, and refunds pages are static pages
linked from the landing-page footer.

## Waitlist

The hero email field carries an email into the qualifying Brand / Creator form.
The form currently saves qualified entries only in this browser's local storage
under `justreddit_waitlist`. It is not connected to a shared database or email
service. The form displays this limitation and does not claim server delivery.
A shared backend must be configured before collecting real waitlist entries.

## Motion graphic

`python scripts/render-explainer.py` regenerates the local MP4 and poster.
Requires Pillow, FFmpeg, and the Windows fonts specified in the renderer.
