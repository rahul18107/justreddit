# Future Reddit marketing blog

This is an editorial/content directory, not a published blog. No articles, empty
landing page, draft URLs, sitemap entries or navigation links have been created.
The App Router already supports `/blog` and `/blog/[slug]` alongside existing
brand and creator routes. Add those routes when the first reviewed article is
ready; no routing or CMS dependency needs to change today.

## Planned topics

| Proposed title | Future URL | Search intent and coverage |
| --- | --- | --- |
| What Is Reddit Marketing? | `/blog/what-is-reddit-marketing` | Definition, Reddit community marketing, organic participation versus disclosed partnerships |
| Reddit Marketing Strategies for Startups | `/blog/reddit-marketing-strategies-for-startups` | Reddit marketing strategy, startup research and participation; explain limits of Reddit growth marketing |
| How to Market a SaaS Product on Reddit | `/blog/reddit-marketing-for-saas` | Audience research, relevant communities, product feedback and transparent Reddit comment marketing |
| Reddit Marketing vs Traditional Advertising | `/blog/reddit-marketing-vs-traditional-advertising` | Compare channels, costs and disclosure requirements without claiming guaranteed results |
| How Brands Can Reach Their Target Audience on Reddit | `/blog/reach-your-target-audience-on-reddit` | Reddit audience marketing and Reddit brand marketing through relevant conversations |
| Reddit Marketing for B2B Companies | `/blog/reddit-marketing-for-b2b` | Research buyer questions, technical audiences and appropriate participation |

These are proposed editorial briefs, not automatically generated pages. The
homepage owns the broad **Reddit Marketing / Reddit Marketing Platform** intent;
`/brands` owns the **Reddit Marketing Tool** intent. Publish each article only
when it answers a distinct question. Do not create near-duplicate pages for
every keyword variation or force all secondary phrases into one article.

## Publication contract

Use a Markdown/MDX file or a CMS record with:

- Unique lowercase hyphenated `slug`, title and useful description.
- `status` (`draft` or `published`) and the real publication timestamp.
- Real author name and, if available, a verified author/profile URL.
- `updatedAt` only when the article was materially updated.
- Reviewed article body, cited primary sources and descriptive image alt text.
- Optional social image; use the site's default card until custom art exists.

The future index, route lookup, `generateStaticParams` and sitemap must all use
the same **published-only** collection. Draft, unknown and malformed slugs must
return a real 404. Do not expose draft content in metadata or build parameters.

## Metadata and page integration

`contentMetadata` in `src/lib/seo.ts` accepts new paths, reuses the primary
canonical origin and social image, and can emit article-specific OG metadata:

```ts
return contentMetadata({
  path: `/blog/${post.slug}`,
  title: `${post.title} | PaidReply`,
  description: post.description,
  article: {
    publishedTime: post.publishedAt,
    ...(post.updatedAt ? { modifiedTime: post.updatedAt } : {}),
    authors: [post.author.name],
  },
});
```

Render one H1, logical H2/H3 sections, a visible byline/date, and crawlable links
to the blog index, related articles and the relevant product page. The article
layout can reuse the site's fonts, header, footer and content width. Extend
`src/app/sitemap.ts` with published article URLs and real dates when routes exist;
the current sitemap correctly contains only the six current public pages.

Add accurate `BlogPosting` and `BreadcrumbList` JSON-LD when articles and visible
breadcrumbs are implemented. Link the real author, canonical article and
PaidReply publisher; do not pre-publish schema for nonexistent articles.

Keep paid partnerships disclosed. Explain that community rules vary and that
disclosure alone does not guarantee permission or prevent moderation. Do not
imply official Reddit affiliation, promise rankings/votes or invent case studies.
