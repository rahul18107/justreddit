import type { Metadata } from "next";
import { DiscoveryPage } from "@/components/DiscoveryPage";

export const metadata: Metadata = {
  title: "Preview your Reddit profile — PaidReply",
  description: "Your public Reddit karma, posts, and account age.",
};

export default function CreatorsPage() {
  return <DiscoveryPage role="creator" />;
}
