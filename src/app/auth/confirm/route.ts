import { NextRequest, NextResponse } from "next/server";
import { authApi, siteUrl } from "@/lib/backend";

// The Supabase email template points here with a token hash. No tokens in dashboards or localStorage.
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  try {
    if (!tokenHash || !/^[a-f0-9]{40,128}$/i.test(tokenHash)) throw new Error("Invalid token");
    const session = await authApi<{ access_token: string; expires_in: number }>("verify", { token_hash: tokenHash, type: "email" });
    const response = NextResponse.redirect(new URL("/account", siteUrl()));
    response.cookies.set("jr_session", session.access_token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.min(session.expires_in, 3600) });
    response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch { return NextResponse.redirect(new URL("/login?error=expired", request.url)); }
}
