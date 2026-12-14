import { discoveryFailure, discoveryResponse, getCreator, readDiscoveryInput } from "@/lib/discovery-server";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const input = await readDiscoveryInput(request);
    return discoveryResponse({ profile: await getCreator(input.username) });
  } catch (error) { return discoveryFailure(error); }
}
