import type { MetadataRoute } from "next";
import { isPreviewDeployment, siteOrigin } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Next serves this at /robots.txt (plural). The wildcard includes search and
  // answer-engine crawlers; no duplicate per-bot rules are needed.
  return {
    rules: isPreviewDeployment
      ? { userAgent: "*", disallow: "/" }
      : { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
    sitemap: `${siteOrigin}/sitemap.xml`,
  };
}
