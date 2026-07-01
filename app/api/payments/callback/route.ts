import { NextRequest, NextResponse } from "next/server";
import { initDb } from "@/lib/db";
import { applyPaymentCallback } from "@/lib/paymentCallback";

export const runtime = "nodejs";

// Public webhook — Provider tarafından çağrılır, auth gerektirmez.
export async function POST(request: NextRequest) {
  await initDb();
  const body = (await request.json()) as { transactionId?: string; status?: string };
  if (!body.transactionId || !body.status) {
    return NextResponse.json({ error: "transactionId ve status erforderlich" }, { status: 400 });
  }

  const result = await applyPaymentCallback(body.transactionId, body.status, body);
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 404 });
  return NextResponse.json({ received: true });
}
