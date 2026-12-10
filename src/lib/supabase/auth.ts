import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Only used by Route Handlers. Google verifies the email for this waitlist;
// the callback clears the session after saving, so no session refresh proxy is needed.
export async function createAuthClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase Google sign-in is not configured.");
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (values) => {
        values.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
}
