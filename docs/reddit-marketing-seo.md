# Reddit marketing SEO implementation

Updated December 29, 2026. The scope is search metadata, a small heading-copy
adjustment, semantic heading levels and the descriptive OG image URL. Product
flows, pricing, layouts, colors, spacing, fonts and marketing sections are retained.

## Metadata and keyword focus

- Homepage title: **Reddit Marketing Platform for Authentic Conversations | PaidReply**
- Homepage description: **PaidReply helps brands reach relevant Reddit conversations through transparent, disclosed partnerships with established Reddit accounts.**
- Primary canonical: `https://www.paidreply.app/`. Next normalizes root-origin
  URL tags without a trailing slash; both serialize to the same root URL.
- Home H1: **Reddit marketing in your buyer's thread.**
- Existing brand-card label is now an H2: **Reddit marketing for brands**.
- The brand tool has its own unique title and description focused on Reddit
  Marketing Tool. Other public pages retain their distinct metadata.
- OG and Twitter titles/descriptions follow each page's search metadata. All
  pages use `summary_large_image`, correctly sized PNG metadata and descriptive
  alt text. OG pages use type `website`.
- No keyword-density targets, meta-keyword lists, hidden copy or keyword pages.
  Remaining secondary terms belong in the future editorial plan where useful.

## Headings and image semantics

The pricing-card audience labels are now H2s above their existing H3 benefit
headings. The example Reddit post title is a styled paragraph rather than a
product-section heading. Discovery headings now follow H1 → H2 → H3, including
profile, result and query sections. CSS selectors follow the new semantics while
retaining their declarations. Image alt attributes are checked; decorative
BrandLogo images intentionally have empty alt beside the visible brand name.

## Technical foundations

- Existing generated `/sitemap.xml` lists all six canonical public pages.
- Existing `/robots.txt` allows public pages and images while excluding API/auth.
- Production pages are indexable; preview deployments remain noindexed, with
  disallow-all robots, an empty sitemap and withheld AI reference documents.
- API/auth responses retain `X-Robots-Tag: noindex, nofollow`.
- All six pages render metadata/content without discovery-provider requests.
- Descriptive primary image: `/paidreply-reddit-marketing-clouds-og.png`, 1200 × 630.
  The prior image assets, aliases and generation script have been removed.
  The supplied cloud artwork is a static PNG; no image-generation request occurs on a visit.
- Existing local fonts, compressed logo/video poster, optimized video and reduced
  motion behavior are retained. No client script or dependency was added.

## Structured data

The homepage retains Organization, WebSite, WebPage and Service entities. Its
Service now identifies disclosed Reddit marketing. A linked SoftwareApplication
entity describes the actual public `/brands` discovery tool: website-profile
creation, profile review and related conversation search. Its category is
BusinessApplication and its runtime is a web browser. This describes existing
software; it does not claim an automated placement dashboard or checkout.

No ratings, reviews, fake company facts or application-price offers were added.
The software entry is descriptive schema, not a claim of eligibility for a
Google software rich result. Local checks parse JSON-LD, validate known fields,
unique entity IDs and all local references. Google/Schema.org hosted validators
remain useful manual checks after deployment.

## Future content

[The blog preparation guide](../content/blog/README.md) contains the six requested
topics, distinct search intents, proposed clean URLs, publication rules and the
future route/sitemap contract. `contentMetadata` supports article canonical and
OG metadata. No blog posts, draft routes, empty index pages or placeholder
structured data were published.

## Verification

```powershell
npm.cmd run build
npm.cmd run lint
npm.cmd run start -- --port 3100
# In another terminal:
npm.cmd run check:seo
node scripts/check-site-browser.mjs
```

The SEO check verifies exact homepage metadata, unique title/description tags,
canonical/social URLs, indexing, one H1 and unskipped heading levels on each
public page, internal link/fragment targets, schema references, image status/type/
dimensions, sitemap, robots, removed legacy image endpoints and a real 404 for `/blog`.
The browser check uses mocked signup responses and never creates a real signup.

### Recorded results

- Production build and ESLint: passed, zero errors or warnings.
- SEO HTTP checks: six pages, six unique titles/descriptions, 14 internal URLs
  including fragment targets, valid heading levels and JSON-LD references.
- Sitemap, robots, canonical/social tags and static PNG checks: passed locally.
- Seven unique rendered image sources: HTTP 200, with alt attributes present.
- Before/after layout snapshots at 390, 768 and 1440 pixels: section positions,
  dimensions and computed typography/colors/spacing matched exactly. Only the
  two intended visible heading texts changed.
- Existing signup and audience/discovery browser checks: passed; no real
  signups, discovery-provider calls or JavaScript exceptions.
- The future article metadata helper and canonical-origin safeguards were
  exercised with an isolated, unpublished fixture.
- **Performance still needs attention:** an isolated local slow-mobile run
  (150 ms latency, 200,000 bytes/s download, 4× CPU slowdown) measured LCP at
  6.42 seconds, with the hero video as the largest-content element. Completed
  resource transfers were about 254 KB, excluding ongoing video streaming;
  there were zero discovery requests or JavaScript exceptions. This is a local
  diagnostic, not field Core Web Vitals or evidence of an SEO-change regression.
  The existing autoplay behavior and analytics installation remain intact.
  A diagnostic browser-only run blocking analytics reduced LCP to 5.01 seconds,
  which suggests third-party loading contributes but is not the only factor.
  More performance profiling is required before claiming a fast-mobile pass;
  metadata changes alone do not resolve that issue.
- Live-site inspection still showed the older deployed title/image, and the
  descriptive PNG URL returned 404. These working-tree changes require deployment.

## Manual configuration after deployment

1. Deploy this working tree. Keep Production `NEXT_PUBLIC_SITE_URL` set to
   `https://www.paidreply.app`; rebuild when environment settings change.
2. Ensure Vercel/CDN redirects bare-domain and old deployment traffic to the
   primary domain. Metadata normalization does not configure host redirects.
3. Verify Search Console/Bing ownership (DNS or the existing optional verification
   variables), submit `https://www.paidreply.app/sitemap.xml`, and inspect key URLs.
4. Run `check:seo` with `SITE_CHECK_URL=https://www.paidreply.app` after deployment.
   Confirm the descriptive image URL is public to social/search crawlers.
5. Use Google's Rich Results Test and Schema Markup Validator on deployed HTML.
   Refresh social caches where available. Monitor field Core Web Vitals and
   indexing in Search Console; local timing checks do not establish field results.
6. Resolve the previously documented launch-date and payment/payout copy conflicts
   before publishing further commercial claims. This SEO task does not choose
   business terms on the owner's behalf.
7. Review the slow-mobile video/rendering and published Tag Manager container
   performance, then measure field results after deployment. Retain the requested
   autoplay/pause behavior and do not remove analytics without an owner decision.

References: [Google SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide),
[Google software app structured data](https://developers.google.com/search/docs/appearance/structured-data/software-app),
[Schema.org SoftwareApplication](https://schema.org/SoftwareApplication).
