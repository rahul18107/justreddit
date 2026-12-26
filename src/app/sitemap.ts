import type { MetadataRoute } from "next";
import { isPreviewDeployment, publicPages, siteOrigin } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  // Only canonical public pages; no API endpoints, hashes, or signup parameters.
  // Omit lastModified rather than inventing a new content date on every request.
  return isPreviewDeployment ? [] : Object.keys(publicPages).map(path => ({
    url: new URL(path, siteOrigin).href,
  }));
}
