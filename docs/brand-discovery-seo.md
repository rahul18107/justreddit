# Brand Discovery SEO

Route: **https://www.paidreply.app/brands**. No new route or landing page.

## Page metadata

- Title: Reddit Brand Monitoring – Find Conversations About Your Brand | PaidReply
- Description: Discover Reddit threads where people discuss your brand, mention your products, compare competitors, and ask for recommendations.
- Canonical: https://www.paidreply.app/brands
- Open Graph and Twitter use the same page-specific title, description and existing clouds OG image, with descriptive image alt text.
- Production inherits indexable robots directives; preview deployments remain noindexed.

`src/lib/brand-seo.ts` configures only the brand route. The shared metadata catalog is intentionally unchanged: the homepage JSON-LD and machine-readable site summary already reference its original brand description. Homepage metadata and schema remain unchanged.

## Search intent and visible content

The existing eyebrow, H1, H2 and introductory paragraphs now describe Reddit brand monitoring, Reddit brand mentions and a Reddit thread finder. They cover product recommendations, competitor comparisons and related discussions without explicit product mentions. All introductory content is present in the initial HTML; JavaScript is required to submit searches and display user-specific results.

The H1 is “Find Conversations About Your Brand on Reddit”. It omits “Every” because provider limits and query coverage cannot guarantee exhaustive results. Existing form controls, layout, styling, result filters and search behavior remain unchanged. The form note clarifies that searches run on demand; the page does not promise continuous monitoring or alerts. Competitor queries depend on website evidence or relevant alternative/comparison topics. Recommendation searches can reveal buying intent, but do not guarantee leads.

Secondary terms such as social listening, product monitoring and conversation monitoring describe overlapping search intent; they are not repeated as a keyword list in visible copy or metadata. No hidden keywords or additional sections were added.

## Structured data and internal linking

The brand route renders one JSON-LD graph containing WebPage and WebApplication entities, with accurate on-demand discovery features. Entity IDs reference the existing PaidReply WebSite, Organization and discovery application identities. No offers, reviews, ratings, exhaustive-coverage claims or new company details are invented. This descriptive schema does not guarantee a search rich result.

The existing homepage discovery button retains `/brands` and now reads “Reddit Brand Monitoring”. The brand page retains its home, creator and footer links. The homepage title, description, canonical, social metadata and JSON-LD are untouched.

## Verification

Run `npm run build`, `npm run lint`, then `npm run start -- --port 3100` and `npm run check:seo`. The SEO check includes exact brand metadata, server-rendered copy, one H1, heading order, one schema graph, canonical URLs, social tags, image alt text, internal links, robots and sitemap coverage. The existing audience browser check exercises search/profile flows with mocked responses so it uses no provider quota.

Implementation verification: build, lint and SEO checks passed. The browser check passed brand/creator flows, query inspection, result filtering, mobile scrolling and horizontal-overflow checks with zero provider calls. Desktop and mobile screenshots were reviewed. Homepage and creator metadata, JSON-LD and headings matched a saved pre-change production-build baseline exactly.

After deploying, inspect `/brands` in Google Search Console and optionally request indexing. A deployment is required for these local changes to reach the public URL. Ranking and social-preview cache refreshes are controlled by the external services.
