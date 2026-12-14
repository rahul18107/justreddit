import { advanceDiscoveryJob, getDiscoveryJob, resumeDiscoveryJob } from "@/lib/discovery-engine";
import { discoveryFailure, discoveryResponse, readDiscoveryInput } from "@/lib/discovery-server";

export const maxDuration = 60;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try { return discoveryResponse(await getDiscoveryJob((await context.params).id)); }
  catch (error) { return discoveryFailure(error); }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const input = await readDiscoveryInput(request, true);
    const id = (await context.params).id;
    const job = input.resume === true ? await resumeDiscoveryJob(id) : await advanceDiscoveryJob(id);
    return discoveryResponse(job, job.status === "running" ? 202 : 200);
  } catch (error) { return discoveryFailure(error); }
}
