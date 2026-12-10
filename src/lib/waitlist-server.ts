import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { WaitlistRole } from "@/lib/waitlist";

export function isWaitlistRole(value: unknown): value is WaitlistRole {
  return value === "brand" || value === "creator";
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function googleWaitlistEnabled() {
  return process.env.GOOGLE_AUTH_ENABLED === "true" && Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY && process.env.SUPABASE_PUBLISHABLE_KEY,
  );
}

export async function saveWaitlistEntry(email: string, role: WaitlistRole, source: "email" | "google") {
  const { error } = await createAdminClient().from("waitlist_entries").upsert(
    { email, role, source },
    { onConflict: "email,role", ignoreDuplicates: true },
  );
  if (error) {
    // Log only the database code; provider messages can contain submitted data.
    console.error("Waitlist database write failed", { code: error.code });
    throw new Error("Waitlist save failed.");
  }
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}
