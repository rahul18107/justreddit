import { aeoTextResponse, llmsIndex } from "@/lib/aeo";

export function GET() {
  return aeoTextResponse(llmsIndex());
}
