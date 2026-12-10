import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAuthClient } from "@/lib/supabase/auth";
import { googleWaitlistEnabled, isWaitlistRole, normalizeEmail, saveWaitlistEntry } from "@/lib/waitlist-server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const destination = new URL("/?waitlist=google-error#waitlist", url.origin);
  const cookieStore = await cookies();
  const role = cookieStore.get("paidreply_waitlist_role")?.value;
  cookieStore.set("paidreply_waitlist_role", "", { path: "/auth", maxAge: 0 });
  const code = url.searchParams.get("code");

  if (googleWaitlistEnabled() && code && isWaitlistRole(role) && !url.searchParams.has("error")) {
    let auth: Awaited<ReturnType<typeof createAuthClient>> | undefined;
    try {
      auth = await createAuthClient();
      // The PKCE verifier is read from an HttpOnly cookie. Never accept an email
      // from the redirect URL or from unverified browser profile data.
      const { data, error } = await auth.auth.exchangeCodeForSession(code);
      const email = normalizeEmail(data.user?.email);
      if (error || !email || !data.user?.email_confirmed_at) throw new Error("Google email not verified.");
      await saveWaitlistEntry(email, role, "google");
      destination.searchParams.set("waitlist", "joined");
    } catch {
      // Preserve the email signup option after cancellation or provider failures.
    } finally {
      // This flow joins a waitlist; it doesn't leave a logged-in app session.
      if (auth) await auth.auth.signOut({ scope: "local" }).catch(() => undefined);
    }
  }

  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
