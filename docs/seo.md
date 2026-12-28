# SEO configuration and checks

All six public pages have unique titles and descriptions, self-referencing
canonical URLs, Open Graph metadata, and X/Twitter large-image previews.
The static `/paidreply-reddit-marketing-clouds-og.png` card is shared. The homepage uses
the requested Reddit Marketing title and disclosure-focused description; other pages retain their
own preview titles and descriptions. Branded favicon, app icon and Apple touch icon are served
locally. The home page includes Organization, WebSite, WebPage, Service and SoftwareApplication JSON-LD.
There are no invented reviews, ratings, business addresses, or search actions.

The complete SEO/AEO file inventory, reference-document behavior and deployment
checklist are in [seo-aeo-checklist.md](seo-aeo-checklist.md).
The current keyword optimization, validation and remaining owner actions are in
[reddit-marketing-seo.md](reddit-marketing-seo.md); future content architecture is
in [the blog guide](../content/blog/README.md).

`src/lib/seo.ts` is the shared source for metadata and sitemap routes.
`/sitemap.xml` lists only the six canonical public pages. `/robots.txt` allows
public pages and excludes API and authentication endpoints. Vercel preview
deployments receive noindex metadata, disallow crawling and an empty sitemap.
Public page content is statically rendered; it does not require a Reddit lookup
or AI request to be crawled.

## Production settings

- Set `NEXT_PUBLIC_SITE_URL=https://www.paidreply.app` in Vercel Production.
  Change it if a custom domain becomes the primary domain. Rebuild/redeploy
  after changing it. Missing, invalid, HTTP or localhost values safely use the
  current public origin above instead of publishing localhost URLs.
  The original `justreddit.vercel.app` and bare `paidreply.app` origins normalize
  to `https://www.paidreply.app`. Social images always use the primary public
  `https://www.paidreply.app/paidreply-reddit-marketing-clouds-og.png` URL.
- Optional `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` accept the
  content value from the corresponding webmaster verification meta tag.
  They are public verification identifiers, not API credentials. DNS
  verification is also possible and requires no app variable.
- After deployment, verify site ownership in Google Search Console and submit
  `https://www.paidreply.app/sitemap.xml`. Repeat for the primary custom
  domain if it changes. This ownership step cannot be completed without access
  to the owner's search-console account or DNS.
- Inspect the deployed home, brands and creators URLs in Search Console and
  use a social card inspector to refresh cached previews. Search engines choose
  when to crawl and what to show; adding metadata does not guarantee ranking.

Keep all local settings in the single ignored `.env` file. No paid SEO services
were added.

The card is a committed 1200 × 630 PNG, not a runtime image or screenshot.
See [design/README.md](design/README.md) for the supplied artwork, removed legacy assets and deployment verification.

## Google Tag Manager

The shared root layout loads the supplied `GTM-NT8ZJ49W` container on every
page through `next/script` after hydration begins. It initializes `dataLayer`
and the supplied `gtag('js', new Date())` command before loading the external
script. The root layout persists during client navigation so the container is
not installed again for each route. No separate GA measurement ID or custom
signup events are added in code; Google Analytics destinations and history/page
view settings belong in the published Tag Manager container.

Redeploy the application, then use the container's installation Test or Tag
Assistant to verify the live site. Loading the container does not by itself
verify that a Google Analytics destination is configured or receiving data.
The privacy page describes the added measurement integration.

Reference: [Google's installation instructions](https://support.google.com/tagmanager/answer/14847097).

## Validation

With a production build running on port 3100:

```powershell
node scripts/check-site-seo.mjs
node scripts/check-site-browser.mjs
```

`SITE_CHECK_URL` can select another server. `SEO_EXPECTED_ORIGIN` can select a
custom canonical origin. The SEO check reads all six routes, checks unique
metadata, canonical and social URLs, structured JSON, headings, image alt text,
fragment links, sitemap entries, robots rules, image responses and a real 404.
It also checks the AI reference text files, API/auth noindex headers and
agreement between the new visible product FAQs and reference answers.
The browser check exercises desktop/mobile CTAs, role selection, mocked signup
failure and retry, reduced motion and a native anchor with JavaScript disabled.
It never creates a real signup or invokes a discovery provider.

References: [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap),
[Google site-name structured data](https://developers.google.com/search/docs/appearance/site-names).
