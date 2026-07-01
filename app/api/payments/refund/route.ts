import { NextRequest, NextResponse } from "next/server";
import { db, initDb } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { refundTransaction } from "@/lib/payment";

export const runtime = "nodejs";

interface PaymentRow {
  id: string;
  user_id: number;
  transaction_id: string | null;
}

export async function POST(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ success: false, message: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as { paymentId?: string; reason?: string };
  if (!body.paymentId) return NextResponse.json({ success: false, message: "paymentId erforderlich" }, { status: 400 });

  const payment = db.prepare<[string], PaymentRow>("SELECT * FROM payment_histories WHERE id = ?").get(body.paymentId);
  if (!payment || payment.user_id !== userId) {
    return NextResponse.json({ success: false, message: "Zahlung nicht gefunden" }, { status: 404 });
  }
  if (!payment.transaction_id) {
    return NextResponse.json({ success: false, message: "Keine Transaktion vorhanden" }, { status: 400 });
  }

  try {
    const result = await refundTransaction({ transactionId: payment.transaction_id, reason: body.reason });
    db.prepare(
      `UPDATE payment_histories SET status = 'refund_waiting', refund_response = ?, update_date = datetime('now') WHERE id = ?`
    ).run(JSON.stringify(result), payment.id);
    return NextResponse.json({ success: true, message: "Refund requested" });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Rückerstattung fehlgeschlagen" },
      { status: 502 }
    );
  }
}
