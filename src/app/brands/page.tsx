import { pageMetadata } from "@/lib/seo";
import { DiscoveryPage } from "@/components/DiscoveryPage";

export const metadata = pageMetadata("/brands");

export default function BrandsPage() {
  return <DiscoveryPage role="brand" />;
}
