import { DiscoveryError, normalizeTopics } from "@/lib/discovery";
import { discoveryFailure, discoveryResponse, readDiscoveryInput } from "@/lib/discovery-server";
import { getWebsitePreview } from "@/lib/website-preview";
import { createDiscoveryJob } from "@/lib/discovery-engine";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const input = await readDiscoveryInput(request);
    if (input.confirmed !== true) throw new DiscoveryError("Confirm your website details before finding Reddit posts.");
    const topics = normalizeTopics(input.topics);
    if (input.window !== "this-week" && input.window !== "this-month") throw new DiscoveryError("Choose the past week or past month.");
    const preview = await getWebsitePreview(input.website);
    return discoveryResponse(await createDiscoveryJob(preview.product, topics, input.window), 202);
  } catch (error) { return discoveryFailure(error); }
}
