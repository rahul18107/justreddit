import "server-only";
import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";
import type { Brand, Order } from "./marketplace";

export function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_ANON_KEY && process.env.NEXT_PUBLIC_SITE_URL);
}

export function siteUrl() {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) throw new Error("The service is not connected yet. Please try again later.");
  return new URL(value).origin;
}

export async function database<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!configured()) throw new Error("The service is not connected yet. Please try again later.");
  const response = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    ...init, cache: "no-store", headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json", Prefer: "return=representation", ...init.headers,
    }, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    // Custom database exceptions contain actionable business-rule failures only.
    if (error.code === "P0001") throw new Error(error.message);
    console.error("Database request failed", response.status, error.code);
    throw new Error("We couldn't save this change. Please try again.");
  }
  const body = await response.text();
  return body ? JSON.parse(body) as T : undefined as T;
}

export const rpc = <T,>(name: string, args: Record<string, unknown>) => database<T>(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
export function hashToken(value: string) { return createHash("sha256").update(value).digest("hex"); }
export function validId(value: string) { if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new Error("Invalid record ID."); return value; }

export async function authApi<T>(path: string, body?: unknown, token?: string): Promise<T> {
  if (!configured()) throw new Error("Email sign-in is not connected yet. Please try again later.");
  const response = await fetch(`${process.env.SUPABASE_URL}/auth/v1/${path}`, {
    method: body ? "POST" : "GET", cache: "no-store", headers: { apikey: process.env.SUPABASE_ANON_KEY!, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Email sign-in failed. Request a new link, or try again shortly.");
  return response.json();
}

export async function currentUser(): Promise<{ id: string; email: string } | null> {
  const token = (await cookies()).get("jr_session")?.value;
  if (!token || !configured()) return null;
  try {
    const user = await authApi<{ id: string; email: string; email_confirmed_at: string | null }>("user", undefined, token);
    return user.email_confirmed_at ? { id: user.id, email: user.email.toLowerCase() } : null;
  } catch { return null; }
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Error("Please sign in using an email link.");
  return user;
}

export function isAdmin(email: string) {
  return (process.env.ADMIN_EMAILS || "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdmin(user.email)) throw new Error("This account does not have admin access.");
  return user;
}

export async function orderBundle(id: string) {
  validId(id);
  const [order] = await database<Order[]>(`orders?id=eq.${id}&limit=1`);
  if (!order) return null;
  const [brand] = await database<Brand[]>(`brands?id=eq.${order.brand_id}&limit=1`);
  return { order, brand };
}

export async function canAccessOrder(order: Order, brand: Brand, emailOnly = false) {
  const user = await currentUser();
  if (user && (user.email === brand.email || isAdmin(user.email))) return true;
  if (emailOnly) return false;
  const token = (await cookies()).get(`jr_order_${order.id}`)?.value;
  if (!token) return false;
  const digest = hashToken(token);
  return digest.length === order.magic_token.length && timingSafeEqual(Buffer.from(digest), Buffer.from(order.magic_token));
}

export async function requireOrder(id: string, emailOnly = false) {
  const bundle = await orderBundle(id);
  if (!bundle || !(await canAccessOrder(bundle.order, bundle.brand, emailOnly))) throw new Error("Sign in with the order email to open this order.");
  return bundle;
}
