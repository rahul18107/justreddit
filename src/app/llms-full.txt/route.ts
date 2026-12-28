import { aeoTextResponse, llmsFull } from "@/lib/aeo";

export function GET() {
  return aeoTextResponse(llmsFull());
}
