import type { Metadata } from "next";
import { productSummary } from "@/lib/site-content";

const deployedOrigin = "https://www.paidreply.app";
const socialImage = `${deployedOrigin}/paidreply-reddit-marketing-clouds-og.png`;
const socialImageAlt = "PaidReply Reddit marketing — Be the answer in your buyer's thread, against dark clouds.";

export function resolveSiteOrigin(configured = process.env.NEXT_PUBLIC_SITE_URL): string {
  try {
    const url = new URL(configured?.trim() || deployedOrigin);
    // A development .env must never publish localhost canonicals in a build.
    if (url.protocol !== "https:" || url.username || url.password ||
      url.hostname === "localhost" || url.hostname === "::1" || url.hostname === "[::1]" ||
      /^127\./.test(url.hostname)) return deployedOrigin;
    // Retire the original deployment URL and normalize the primary domain.
    if (url.origin === "https://justreddit.vercel.app" || url.origin === "https://paidreply.app") return deployedOrigin;
    return url.origin;
  } catch {
    return deployedOrigin;
  }
}

export const siteOrigin = resolveSiteOrigin();
export const isPreviewDeployment = process.env.VERCEL_ENV === "preview";

export const publicPages = {
  "/": {
    title: "Reddit Marketing Platform for Authentic Conversations | PaidReply",
    description: "PaidReply helps brands reach relevant Reddit conversations through transparent, disclosed partnerships with established Reddit accounts.",
  },
  "/brands": {
    title: "Reddit Marketing Tool for Brand Conversations | PaidReply",
    description: "Use PaidReply's Reddit marketing tool to find discussions related to your product and audience. Review your website profile before searching Reddit.",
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

type ContentMetadata = {
  path: `/${string}`;
  title: string;
  description: string;
  // Available to future published blog articles; no draft/empty routes created.
  article?: { publishedTime: string; modifiedTime?: string; authors: string[] };
};

export function contentMetadata({ path, title, description, article }: ContentMetadata): Metadata {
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
      ...(article ? { type: "article" as const, ...article } : { type: "website" as const }),
      images: [{
        url: socialImage,
        width: 1200,
        height: 630,
        type: "image/png",
        alt: socialImageAlt,
      }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: socialImage, alt: socialImageAlt }],
    },
  };
}

export function pageMetadata(path: PublicPage): Metadata {
  return contentMetadata({ path, ...publicPages[path] });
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
        mainEntity: { "@id": `${siteOrigin}/#service` },
        mentions: { "@id": `${siteOrigin}/#discovery-application` },
        inLanguage: "en",
      },
      {
        "@type": "Service",
        "@id": `${siteOrigin}/#service`,
        name: "PaidReply Reddit placements",
        serviceType: "Reddit marketing through disclosed creator placements",
        description: productSummary,
        url: `${siteOrigin}/`,
        provider: { "@id": `${siteOrigin}/#organization` },
        audience: [
          { "@type": "Audience", audienceType: "Brands" },
          { "@type": "Audience", audienceType: "Reddit creators" },
        ],
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteOrigin}/#discovery-application`,
        name: "PaidReply Reddit conversation discovery",
        url: `${siteOrigin}/brands`,
        description: publicPages["/brands"].description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web browser",
        publisher: { "@id": `${siteOrigin}/#organization` },
        isPartOf: { "@id": `${siteOrigin}/#website` },
        featureList: [
          "Build a product profile from a public website URL or domain",
          "Review the product profile before searching",
          "Find related public Reddit conversations",
        ],
      },
    ],
  };
}
