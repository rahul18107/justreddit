import { database, rpc, validId } from "@/lib/backend";
import { verifyStripeSignature } from "@/lib/payments";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Webhook not configured" }, { status: 503 });
  const body = await request.text();
  if (!verifyStripeSignature(body, request.headers.get("stripe-signature") || "", secret)) return Response.json({ error: "Invalid signature" }, { status: 400 });
  try {
    const event = JSON.parse(body);
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object;
      if (session.payment_status !== "paid") return Response.json({ received: true });
      if (session.mode !== "payment" || session.currency !== "usd" || typeof session.payment_intent !== "string" || !Number.isSafeInteger(session.amount_total)) return Response.json({ error: "Payment mismatch" }, { status: 400 });
      const id = validId(session.metadata?.order_id || "");
      if (session.client_reference_id !== id) return Response.json({ error: "Order mismatch" }, { status: 400 });
      await rpc("confirm_payment", { p_order: id, p_session: session.id, p_intent: session.payment_intent, p_amount: session.amount_total });
      // Confirming payment is transactional and idempotent; provider retries are safe.
      await database("events", { method: "POST", body: JSON.stringify({ order_id: id, type: "payment.webhook", payload: { provider_event_id: event.id, session_id: session.id } }) });
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error("Payment webhook processing failed", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: "Could not process event; retry required" }, { status: 500 });
  }
}
