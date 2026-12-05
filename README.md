# JustReddit

A Next.js landing page for disclosed Reddit placements.

## Production preview

Run `npm run build`, then `npm run start -- --port 3100`. Open http://localhost:3100.
The production server does not include the Next.js development overlay.
Use `npm run dev` only when actively developing.

## Launch details

Launch dates, staffed subreddit availability, and pack prices live in
`src/lib/launch.ts`. Only list subreddits with confirmed vetted creators.
Starter is $50 for two placements; the pack of five is $100. Founding creators keep 95% of each placement's price.
Set `NEXT_PUBLIC_SITE_URL` to the deployed origin for absolute social image URLs.

## Waitlist

The hero email field carries an email into the qualifying Brand / Creator form.
The form currently saves qualified entries only in this browser's local storage
under `justreddit_waitlist`. It is not connected to a shared database or email
service. The form displays this limitation and does not claim server delivery.
A shared backend must be configured before collecting real waitlist entries.

## Motion graphic

`python scripts/render-explainer.py` regenerates the local MP4 and poster.
Requires Pillow, FFmpeg, and the Windows fonts specified in the renderer.
