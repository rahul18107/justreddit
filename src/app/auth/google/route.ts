import { cookies } from "next/headers";
import { createAuthClient } from "@/lib/supabase/auth";
import { googleWaitlistEnabled, isSameOrigin, isWaitlistRole } from "@/lib/waitlist-server";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  if (!googleWaitlistEnabled()) {
    return Response.json({ error: "Google sign-in isn't available yet. Please join with your email." }, { status: 503 });
  }
  let input;
  try { input = await request.json(); } catch {
    return Response.json({ error: "Choose brand or creator first." }, { status: 400 });
  }
  if (!isWaitlistRole(input?.role)) return Response.json({ error: "Choose brand or creator first." }, { status: 400 });

  try {
    const auth = await createAuthClient();
    const { data, error } = await auth.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: new URL("/auth/callback", request.url).toString(),
        skipBrowserRedirect: true,
      },
    });
    if (error || !data.url) throw new Error("Google redirect unavailable.");
    const cookieStore = await cookies();
    cookieStore.set("paidreply_waitlist_role", input.role, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/auth", maxAge: 600,
    });
    return Response.json({ url: data.url }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Google sign-in couldn't start. Please try again or join with your email." }, { status: 503 });
  }
}
