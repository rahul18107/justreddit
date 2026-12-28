# SEO and answer-engine discovery inventory

Implemented for PaidReply, December 27, 2026. The primary origin defaults to
`https://www.paidreply.app`; `NEXT_PUBLIC_SITE_URL` selects a custom HTTPS
primary domain. All generated URLs use that shared setting.

## Files and public endpoints

| Purpose | Project file | Public URL / behavior |
| --- | --- | --- |
| Crawler policy | `src/app/robots.ts` | `/robots.txt`; allows public pages, excludes `/api/` and `/auth/`, links the sitemap |
| Canonical sitemap | `src/app/sitemap.ts` | `/sitemap.xml`; lists the six public HTML pages |
| AI-readable index | `src/app/llms.txt/route.ts` | `/llms.txt`; concise site overview and authoritative page links |
| AI-readable product facts | `src/app/llms-full.txt/route.ts` | `/llms-full.txt`; product facts, public tool descriptions, criteria, pricing and Q&A |
| Reference document generator | `src/lib/aeo.ts` | Generates both text files without crawling websites or calling providers |
| Shared visible answers | `src/lib/site-content.ts` | Product description, creator criteria and four product FAQs reused by the UI and text summary |
| Page SEO and entities | `src/lib/seo.ts` | Unique titles/descriptions, canonical URLs, Open Graph and X metadata; Organization, WebSite, WebPage, Service and SoftwareApplication JSON-LD |
| Site-wide configuration | `src/app/layout.tsx` | Language, robots meta, webmaster verification and a `rel="describedby"` link to `/llms.txt` |
| Homepage answers | `src/app/page.tsx` | Four concise product FAQs added to the existing visible FAQ; no new UI section |
| Non-page indexing rules | `next.config.ts` | `X-Robots-Tag: noindex, nofollow` on API/auth responses |
| Social image | `public/paidreply-reddit-marketing-clouds-og.png` | User-supplied cloud artwork, optimized to a static 1200 × 630 PNG; prior artwork and aliases removed |
| Brand icons | `src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png` | Browser favicon, app icon and Apple touch icon |
| Read-only validation | `scripts/check-site-seo.mjs` | `npm run check:seo` against a running production build |

`robots.txt` is the correct plural filename. Next.js generates it from
`src/app/robots.ts`; do not add a second `public/robots.txt` or a misspelled
`robot.txt`. The same applies to `sitemap.xml`. The `.txt` route folders above
are real project files that generate the text documents at build time.

## Existing foundations retained

- Server-rendered public content, one H1 per page, image alt attributes and
  linked brand/creator/legal pages.
- A canonical URL per public HTML page; signup/query parameters are excluded
  from the sitemap. No invented last-modified dates.
- Indexable public production pages. Vercel previews are noindexed, have a
  disallow-all robots policy and an empty sitemap. The two AI reference files
  return 404 on previews.
- The wildcard robots rule covers compliant search and answer-engine crawlers;
  public content is not blocked by an AI-specific rule. This does not bypass
  any Vercel deployment protection or CDN bot settings.
- AI reference files have `text/plain; charset=utf-8` and `noindex, follow`.
  They are readable reference documents, not duplicate HTML landing pages.
- Optional Google/Bing verification metadata and the existing Google Tag
  Manager integration remain available.

## What these files do not promise

`llms.txt` is an optional proposal that some tools can use to discover concise
public information. It is not a Google ranking requirement. Google says its
Search AI features use ordinary Search foundations and do not give `llms.txt`
special ranking treatment. Neither these files nor structured data guarantee
indexing, ranking, an AI citation or a rich result.

There are no hidden model instructions, fabricated reviews/ratings, unverified
addresses, fake publish dates or AI-generated testimonials. The summary does
not expose `.env`, customer information, submitted profiles, jobs or provider
responses. Robots directives are crawler guidance, not access control.

The visible FAQ and the new reference answers share a source. No FAQ rich-result
claim is made for this commercial site; Google's FAQ rich-result eligibility
is limited. No payment integrations or new paid services are introduced.

## Owner actions after deployment

1. Set the primary HTTPS `NEXT_PUBLIC_SITE_URL` in Vercel Production, and
   redeploy. Local settings still belong in the single ignored `.env` file.
2. Open `/robots.txt`, `/sitemap.xml`, `/llms.txt` and `/llms-full.txt` on the
   live primary domain; confirm none are behind a login or deployment wall.
3. Verify ownership in Google Search Console and Bing Webmaster Tools. Optional
   `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` values use the meta-tag
   content supplied by those services. DNS verification also works.
4. Submit `/sitemap.xml` in both services and inspect the home, brand and creator
   pages. Monitor indexing, search impressions and analytics referrals.
5. Check any CDN/WAF crawler policy if a search or answer bot cannot reach the
   public pages. Do not expose API/auth routes or credentials for crawling.
6. Keep product facts accurate. Existing pages contain business-copy questions
   that require an owner decision: the homepage and refunds page disagree about
   payment timing, and FAQ/refunds/pricing copy describe creator payout shares
   differently. The waitlist section also contains a past launch date. The new
   reference summary avoids choosing a payment/payout policy or repeating that
   date; confirm the intended terms before publishing those claims elsewhere.

## Validation

```powershell
npm.cmd run build
npm.cmd run start -- --port 3100
# In a second terminal:
npm.cmd run check:seo
```

`SITE_CHECK_URL` selects another test server. `SEO_EXPECTED_ORIGIN` selects the
expected canonical origin. For a build made with `VERCEL_ENV=preview`, set
`SEO_EXPECT_PREVIEW=1` when checking. The check verifies HTTP status/content
types, indexing policies, canonical/social metadata, structured entities,
anchors, sitemap coverage, image responses, text references and equality of
shared FAQ answers. It does not submit user forms or invoke external providers.

Sources: [Google's AI Search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide),
[Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap),
[llms.txt proposal](https://llmstxt.org/),
[Google FAQ rich-result policy](https://developers.google.com/search/blog/2023/08/howto-faq-changes).
