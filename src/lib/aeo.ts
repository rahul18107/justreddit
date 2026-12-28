import { isPreviewDeployment, publicPages, siteOrigin } from "@/lib/seo";
import { creatorCriteria, productFaqs, productSummary } from "@/lib/site-content";

const referenceLinks = [
  ["PaidReply home", "/", "Product overview, pricing, how placements work, and public FAQs."],
  ["For brands", "/brands", "Website understanding and Reddit conversation discovery."],
  ["For creators", "/creators", "Public Reddit profile checker and creator criteria."],
  ["Terms", "/terms", "Service terms, creator independence, disclosure, and account ownership."],
  ["Privacy", "/privacy", "Waitlist data, optional Google sign-in, and website measurement."],
  ["Refunds", "/refunds", "Published placement refund policy."],
] as const;

function links() {
  return referenceLinks.map(([title, path, description]) =>
    `- [${title}](${new URL(path, siteOrigin).href}): ${description}`).join("\n");
}

export function llmsIndex() {
  return `# PaidReply

> ${productSummary}

The public site provides brand conversation discovery, a creator profile checker,
and a waitlist for brands and creators. Creators publish from their own accounts;
brands do not receive creator logins. Paid partnerships are disclosed.

## Public pages

${links()}

## Reference

- [Product facts and answers](${siteOrigin}/llms-full.txt): Plain-text product overview, public tool descriptions, and answers shared with the website FAQ.
- [XML sitemap](${siteOrigin}/sitemap.xml): Canonical public HTML pages.

## Optional

- [Founder on X](https://x.com/not_rahul_): Rahul, the builder linked from the public website.
`;
}

export function llmsFull() {
  return `# PaidReply: product facts and answers

Source: ${siteOrigin}/

${productSummary}

## Current website

The website offers public Reddit discovery previews and a waitlist for brands
and creators. Placement pricing is presented on the site; there is no online
checkout or payment processing in this website. Optional Google sign-in is for
joining the waitlist, not an account dashboard.

## Brand discovery

${publicPages["/brands"].description}

The visitor supplies a full website URL or a domain. Public website content is
used to prepare a product profile for review before Reddit searching. Discovery
covers product mentions, specific problems and features, and broader related
audience conversations. Search success depends on provider availability and
the available public discussions; specific results are not guaranteed.

## Creator profiles

${creatorCriteria.map(criterion => `- ${criterion}`).join("\n")}

The public profile checker shows available Reddit karma and account age.
The criteria are displayed as guidance; signup and sign-in do not automatically
enforce eligibility. Creators keep control of their own Reddit accounts.

## Product questions

${productFaqs.map(({ q, a }) => `### ${q}\n\n${a}`).join("\n\n")}

## Disclosure and relationship to Reddit

Creators disclose paid partnerships and are responsible for following Reddit
and subreddit rules. PaidReply is not affiliated with Reddit, Inc. Placements
are not a guarantee of votes, rankings, conversions, or continued visibility.

## Public source pages

${links()}
`;
}

export function aeoTextResponse(text: string) {
  // These are public reference documents, not additional search landing pages.
  // Keep previews from exposing a competing copy or being indexed.
  return new Response(isPreviewDeployment ? "Not found\n" : text, {
    status: isPreviewDeployment ? 404 : 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}
