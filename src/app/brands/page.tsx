import type { Metadata } from "next";
import { DiscoveryPage } from "@/components/DiscoveryPage";

export const metadata: Metadata = {
  title: "Find Reddit conversations for your brand — PaidReply",
  description: "Understand your audience ecosystem and discover the Reddit conversations they participate in.",
};

export default function BrandsPage() {
  return <DiscoveryPage role="brand" />;
}
