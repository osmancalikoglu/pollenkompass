import { NextRequest, NextResponse } from "next/server";
import { dbGet, dbRun, initDb } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { cancelTransaction } from "@/lib/payment";

export const runtime = "nodejs";

interface PaymentRow {
  id: string;
  user_id: number;
  transaction_id: string | null;
  status: string;
}

// Not: orijinal entegrasyon rehberi "cancelSubscription" adını kullanıyor (abonelik odaklı);
// burada tek seferlik siparişler için aynı sözleşmeyle "sipariş iptali" olarak kullanılıyor.
export async function POST(request: NextRequest) {
  await initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ success: false, message: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as { paymentId?: string };
  if (!body.paymentId) return NextResponse.json({ success: false, message: "paymentId erforderlich" }, { status: 400 });

  const payment = await dbGet<PaymentRow>("SELECT * FROM payment_histories WHERE id = ?", [body.paymentId]);
  if (!payment || payment.user_id !== userId) {
    return NextResponse.json({ success: false, message: "Zahlung nicht gefunden" }, { status: 404 });
  }
  if (!payment.transaction_id) {
    return NextResponse.json({ success: false, message: "Keine Transaktion vorhanden" }, { status: 400 });
  }

  try {
    const result = await cancelTransaction({ transactionId: payment.transaction_id });
    await dbRun(
      `UPDATE payment_histories SET status = 'cancel_waiting', cancel_response = ?, update_date = datetime('now') WHERE id = ?`,
      [JSON.stringify(result), payment.id]
    );
    return NextResponse.json({ success: true, message: "Cancellation requested" });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Stornierung fehlgeschlagen" },
      { status: 502 }
    );
  }
}
