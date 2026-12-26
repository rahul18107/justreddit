import type { Metadata } from "next";

const deployedOrigin = "https://justreddit.vercel.app";

export function resolveSiteOrigin(configured = process.env.NEXT_PUBLIC_SITE_URL): string {
  try {
    const url = new URL(configured?.trim() || deployedOrigin);
    // A development .env must never publish localhost canonicals in a build.
    if (url.protocol !== "https:" || url.username || url.password ||
      url.hostname === "localhost" || url.hostname === "::1" || url.hostname === "[::1]" ||
      /^127\./.test(url.hostname)) return deployedOrigin;
    return url.origin;
  } catch {
    return deployedOrigin;
  }
}

export const siteOrigin = resolveSiteOrigin();
export const isPreviewDeployment = process.env.VERCEL_ENV === "preview";

export const publicPages = {
  "/": {
    title: "PaidReply — Reddit marketing for brands & creators",
    description: "Find relevant Reddit conversations and work with creators on disclosed paid placements. Start with 2 placements for $50. Join the PaidReply waitlist.",
  },
  "/brands": {
    title: "Find Reddit conversations for your brand — PaidReply",
    description: "Enter your website to discover Reddit discussions related to your product, audience, and the problems you solve. Review your profile before searching.",
  },
  "/creators": {
    title: "Reddit creator profile checker & waitlist — PaidReply",
    description: "Check your public Reddit karma and account age, then join the PaidReply creator waitlist. Creator criteria: an account at least 2 years old and 1,000 karma.",
  },
  "/terms": {
    title: "Terms — PaidReply",
    description: "Read PaidReply's terms for brands and creators, including disclosed Reddit placements, creator account ownership, payment, and community rules.",
  },
  "/privacy": {
    title: "Privacy — PaidReply",
    description: "Learn how PaidReply handles waitlist emails, public Reddit profile information, website submissions, and optional Google sign-in data.",
  },
  "/refunds": {
    title: "Refunds — PaidReply",
    description: "Read PaidReply's placement refund and replacement policy, including removals within 48 hours, delivery timing, and when payment is collected.",
  },
} as const;

export type PublicPage = keyof typeof publicPages;

export function pageMetadata(path: PublicPage): Metadata {
  const { title, description } = publicPages[path];
  return {
    title,
    description,
    alternates: { canonical: new URL(path, siteOrigin).href },
    openGraph: {
      title,
      description,
      url: new URL(path, siteOrigin).href,
      siteName: "PaidReply",
      locale: "en_US",
      type: "website",
      images: [{
        url: new URL("/opengraph-image", siteOrigin).href,
        width: 1200,
        height: 630,
        alt: "PaidReply — disclosed Reddit placements for brands and creators",
      }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: new URL("/opengraph-image", siteOrigin).href, alt: "PaidReply — disclosed Reddit placements for brands and creators" }],
    },
  };
}

export function homeStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteOrigin}/#organization`,
        name: "PaidReply",
        url: `${siteOrigin}/`,
        logo: {
          "@type": "ImageObject",
          url: `${siteOrigin}/icon.png`,
          width: 192,
          height: 192,
        },
        description: publicPages["/"].description,
      },
      {
        "@type": "WebSite",
        "@id": `${siteOrigin}/#website`,
        name: "PaidReply",
        url: `${siteOrigin}/`,
        inLanguage: "en",
        publisher: { "@id": `${siteOrigin}/#organization` },
      },
      {
        "@type": "WebPage",
        "@id": `${siteOrigin}/#webpage`,
        url: `${siteOrigin}/`,
        name: publicPages["/"].title,
        description: publicPages["/"].description,
        isPartOf: { "@id": `${siteOrigin}/#website` },
        about: { "@id": `${siteOrigin}/#organization` },
        inLanguage: "en",
      },
    ],
  };
}
