import { NextRequest, NextResponse } from "next/server";
import { dbGet, dbRun, initDb } from "@/lib/db";

export const runtime = "nodejs";

interface Body {
  transactionId?: string;
  paymentTransactionId?: string;
  status?: string;
}

// Public webhook — Provider iade sonucunu buraya gönderir.
export async function POST(request: NextRequest) {
  await initDb();
  const body = (await request.json()) as Body;
  const originalTransactionId = body.paymentTransactionId ?? body.transactionId;
  if (!originalTransactionId) {
    return NextResponse.json({ error: "paymentTransactionId erforderlich" }, { status: 400 });
  }

  const row = await dbGet<{ id: string }>("SELECT id FROM payment_histories WHERE transaction_id = ?", [
    originalTransactionId,
  ]);
  if (!row) return NextResponse.json({ error: "payment_not_found" }, { status: 404 });

  await dbRun(
    `UPDATE payment_histories SET status = ?, refund_callback_response = ?, update_date = datetime('now') WHERE id = ?`,
    [body.status ?? "refund error", JSON.stringify(body), row.id]
  );

  return NextResponse.json({ received: true });
}
