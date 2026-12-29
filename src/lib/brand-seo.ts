import { contentMetadata, siteOrigin } from "@/lib/seo";

// Keep this route's SEO independent of the homepage's existing metadata/schema.
const title = "Reddit Brand Monitoring – Find Conversations About Your Brand | PaidReply";
const description = "Discover Reddit threads where people discuss your brand, mention your products, compare competitors, and ask for recommendations.";
const url = `${siteOrigin}/brands`;

export const brandMetadata = contentMetadata({ path: "/brands", title, description });

export function brandStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: "en",
        isPartOf: { "@id": `${siteOrigin}/#website` },
        mainEntity: { "@id": `${siteOrigin}/#discovery-application` },
      },
      {
        "@type": "WebApplication",
        "@id": `${siteOrigin}/#discovery-application`,
        name: "PaidReply Reddit conversation discovery",
        url,
        description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web browser",
        browserRequirements: "Requires JavaScript for interactive searches",
        publisher: { "@id": `${siteOrigin}/#organization` },
        featureList: [
          "Understand a product from its public website URL or domain before finding relevant conversations",
          "Run on-demand searches for public Reddit brand mentions and product discussions",
          "Find related audience conversations without requiring an explicit brand mention",
          "Search recommendation threads and alternative or competitor discussions using the product profile",
        ],
      },
    ],
  };
}
