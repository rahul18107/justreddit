# JustReddit

A Next.js landing page for disclosed Reddit placements.

## Production preview

Run `npm run build`, then `npm run start`. Open http://localhost:3000.
The production server does not include the Next.js development overlay.
Use `npm run dev` only when actively developing.

## Launch details

Confirmed launch month, subreddit availability, five-placement pricing, and custom
pack details belong in `src/lib/launch.ts`. Unconfirmed values display as
"To be announced" rather than presenting invented availability or prices.

## Waitlist

The hero email field carries an email into the qualifying Brand / Creator form.
The form currently saves qualified entries only in this browser's local storage
under `justreddit_waitlist`. It is not connected to a shared database or email
service. The form displays this limitation and does not claim server delivery.
A shared backend must be configured before collecting real waitlist entries.

## Motion graphic

`python scripts/render-explainer.py` regenerates the local MP4 and poster.
Requires Pillow, FFmpeg, and the Windows fonts specified in the renderer.
