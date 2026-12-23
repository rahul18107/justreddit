# Landing page loading

The landing page, brand form and creator form are statically rendered. Opening the landing page does not start website analysis or Reddit searches.

The initial media setup downloaded a 1,098,315-byte logo for a roughly 28-pixel header icon and automatically played a 21,286,329-byte hero video. The header also initialized a viewport-wide WebGL canvas and animation loop without interaction.

Changes:

- Serve a 96-pixel WebP made from the original logo: 800 bytes.
- Serve a 1280×720 H.264/AAC video with MP4 fast-start metadata: 2,625,515 bytes. The original file remains available. Audio, full duration, poster and native controls are retained.
- Use `preload="none"`; automatic playback waits until the document load event plus 250 ms, and requires the video to be visible. Reduced motion, Data Saver and reported slow connections prevent automatic playback. Manual playback remains available.
- Load the decorative header WebGL engine on pointer interaction and stop it after pointer departure or when the document is hidden.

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
