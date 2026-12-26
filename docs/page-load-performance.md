# Landing page loading

The landing page, brand form and creator form are statically rendered. Opening the landing page does not start website analysis or Reddit searches.

The initial media setup downloaded a 1,098,315-byte logo for a roughly 28-pixel header icon and automatically played a 21,286,329-byte hero video. The header also initialized a viewport-wide WebGL canvas and animation loop without interaction.

Changes:

- Serve a 96-pixel WebP made from the original logo: 800 bytes.
- Serve a 1280×720 H.264/AAC video with MP4 fast-start metadata: 2,625,515 bytes. The original file remains available. Audio, full duration, poster and native controls are retained.
- The optimized video starts playing muted as soon as it is sufficiently visible (35% of its area), pauses when scrolled out of view or the tab is hidden, and resumes from the same position on return. Metadata preloading is enabled. Reduced motion and intentional manual pauses are respected. Playback does not wait for the document load event or depend on a connection-speed check.
- Remove the decorative header WebGL animation entirely. The navbar uses a plain waitlist link with the same placement and action.

Validation used `next build` / `next start`, fresh Chrome profiles, browser cache disabled, and `scripts/measure-page-load.mjs`. The mobile simulation uses a 390×844 viewport, 150 ms latency, 200,000 bytes/second download throughput, and 4× CPU throttling.

Before changes, the mobile logo download took about 11.2 seconds and the document had not reached its load event after the 12-second observation window. After changes, the document load event occurred around 3.3–3.7 seconds on mobile and 0.6 seconds on desktop. These are local diagnostic samples, not deployed-site measurements or a guaranteed speed. First-paint timing varies; the measured improvement is in document completion and unnecessary media/rendering work.

Final browser checks reported no runtime exceptions and no discovery requests during page opening. The optimized video decoded at 1280×720 and played successfully. Its range request returned HTTP 206. Production build, TypeScript, lint and whitespace checks passed.

To repeat (PowerShell):

```powershell
npm.cmd run build
npm.cmd run start -- -p 3100
# In another terminal:
node scripts/measure-page-load.mjs
$env:PERF_MOBILE='1'
node scripts/measure-page-load.mjs
```

`PERF_URL` overrides the URL. `PERF_CHECK_VIDEO=1` also checks manual playback. The script never submits discovery forms. Development mode compiles routes on demand, so assess deployment performance using a production build.

Website crawling, AI understanding and Monid Reddit searches are separate operations after submission; these media changes do not shorten external provider response times.

## Placement button and responsiveness review (December 26, 2026)

All four signup CTAs reached the form in the baseline desktop/mobile browser
checks; a permanent freeze was not reproduced. The existing action animated a
scroll of about 5,300 desktop / 6,500 mobile pixels and focused the email field
on the next frame. That long transition and touch keyboard activation could
make the jump feel stuck. Placement CTAs now scroll immediately, clear the
sticky header, and focus email only on devices with a fine pointer. Modified
clicks and the native hash-link fallback are preserved. Brand CTAs explicitly
select the brand role; the creator CTA selects creator. Signup submission still
has a bounded 15-second request, displays a pending label and re-enables retry
after failure.

Additional rendering/asset changes:

- Remove SVG Gaussian blur/color-matrix button effects; keep the button size,
  rounded appearance and a short background-color hover transition. Restrict
  hover effects to devices that support hover.
- Replace sticky-header backdrop blur with a nearly opaque black background
  on landing, discovery and legal pages, avoiding background-filter work while
  scrolling.
- Replace the 73,103-byte favicon with a branded 32px RGBA ICO (1,203 bytes),
  plus separate app/Apple icons for their intended sizes.
- Serve a 15,268-byte WebP video poster instead of the 71,712-byte JPEG. Keep
  video playback behavior and native controls.
- Respect reduced motion for entrance and decorative CSS animations.

Using the same local production/mobile simulation as above, a fresh-profile
sample before this review loaded in 2,691.5 ms (LCP 2,652 ms). Afterward it
loaded in 2,337.2 ms (LCP 2,324 ms). Completed-resource transfer sizes reported
by Resource Timing dropped from 381,118 to 252,272 bytes; these exclude the
still-streaming video. Autoplay intentionally still transfers video data while
the player is visible. These are local samples, not field Core Web Vitals or
a hosted-site guarantee.

`scripts/check-site-browser.mjs` verified all four CTAs at 1440px and 390px,
with the signup email visible by the 100ms checkpoint. Touch-input emulation
confirmed no forced email focus, and desktop focus was retained. Mocked signup
failure/retry, creator role, reduced motion and no-JavaScript anchor navigation
passed without real submissions. Existing discovery browser regressions,
86 discovery tests and 6 waitlist tests passed. Video autoplay/offscreen pause/
resume was rechecked under mobile throttling. No page-open discovery requests
or browser runtime exceptions were observed.

SEO routes and deployment configuration are documented in [seo.md](seo.md).
