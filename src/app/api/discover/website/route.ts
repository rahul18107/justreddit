import { discoveryFailure, discoveryResponse, readDiscoveryInput } from "@/lib/discovery-server";
import { getWebsitePreview } from "@/lib/website-preview";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const input = await readDiscoveryInput(request);
    const preview = await getWebsitePreview(input.website);
    return discoveryResponse({ preview });
  } catch (error) { return discoveryFailure(error); }
}
