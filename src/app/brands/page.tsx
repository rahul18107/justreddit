import { brandMetadata, brandStructuredData } from "@/lib/brand-seo";
import { DiscoveryPage } from "@/components/DiscoveryPage";

export const metadata = brandMetadata;

export default function BrandsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(brandStructuredData()).replace(/</g, "\\u003c") }}
      />
      <DiscoveryPage role="brand" />
    </>
  );
}
