import { pageMetadata } from "@/lib/seo";
import { DiscoveryPage } from "@/components/DiscoveryPage";

export const metadata = pageMetadata("/creators");

export default function CreatorsPage() {
  return <DiscoveryPage role="creator" />;
}
