import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export async function stripe<T>(path: string, fields?: Record<string, string>, idempotencyKey?: string): Promise<T> {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Payments are not connected yet. Your order is saved and nothing has been charged.");
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: fields ? "POST" : "GET", cache: "no-store",
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Stripe-Version": "2026-11-18.endive", ...(fields ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
    body: fields ? new URLSearchParams(fields) : undefined, signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) { console.error("Payment provider request failed", response.status); throw new Error("The payment provider couldn't complete this request. Please try again."); }
  return response.json();
}

export function verifyStripeSignature(body: string, signature: string, secret: string, now = Date.now()) {
  const parts = signature.split(",").map(part => part.split("="));
  const stamp = parts.find(([key]) => key === "t")?.[1];
  if (!stamp || !/^\d+$/.test(stamp) || Math.abs(now / 1000 - Number(stamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${stamp}.${body}`).digest();
  return parts.filter(([key]) => key === "v1").some(([, value]) => {
    if (!/^[a-f0-9]{64}$/i.test(value || "")) return false;
    return timingSafeEqual(expected, Buffer.from(value, "hex"));
  });
}
