import type { MetadataRoute } from "next";
import { isPreviewDeployment, siteOrigin } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: isPreviewDeployment
      ? { userAgent: "*", disallow: "/" }
      : { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
    sitemap: `${siteOrigin}/sitemap.xml`,
  };
}
