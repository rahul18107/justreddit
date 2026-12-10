import { isSameOrigin, isWaitlistRole, normalizeEmail, saveWaitlistEntry } from "@/lib/waitlist-server";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return Response.json({ error: "Expected a JSON request." }, { status: 415 });
  }

  // Limit the body while reading, including requests without Content-Length.
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: "Enter your email and choose a role." }, { status: 400 });
  let body = "";
  let bytes = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 2048) {
        await reader.cancel();
        return Response.json({ error: "Request is too large." }, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return Response.json({ error: "Could not read your signup. Please try again." }, { status: 400 });
  }

  let input;
  try { input = JSON.parse(body); } catch {
    return Response.json({ error: "Invalid signup details." }, { status: 400 });
  }
  const email = normalizeEmail(input?.email);
  if (!email || !isWaitlistRole(input?.role)) {
    return Response.json({ error: "Enter a valid email and choose brand or creator." }, { status: 400 });
  }
  // Quietly discard automated submissions to the honeypot.
  if (input.website) return Response.json({ success: true });

  try {
    await saveWaitlistEntry(email, input.role, "email");
    return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "We couldn't save your signup. Please try again shortly." }, { status: 503 });
  }
}
