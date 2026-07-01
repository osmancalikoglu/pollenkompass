import { NextRequest, NextResponse } from "next/server";
import { db, initDb } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { applyPaymentCallback } from "@/lib/paymentCallback";

export const runtime = "nodejs";

interface PaymentRow {
  id: string;
  user_id: number;
  transaction_id: string | null;
}

/**
 * Nur für lokale Entwicklung: simuliert den Provider-Webhook (`/api/payments/callback`),
 * ohne echtes Gateway. In Produktion deaktiviert — echte Ergebnisse kommen ausschließlich
 * über MERCHANT_CALLBACK vom Provider.
 */
export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "In Produktion nicht verfügbar" }, { status: 403 });
  }

  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as { paymentId?: string; status?: "finished" | "error" };
  if (!body.paymentId) return NextResponse.json({ error: "paymentId erforderlich" }, { status: 400 });

  const payment = db.prepare<[string], PaymentRow>("SELECT * FROM payment_histories WHERE id = ?").get(body.paymentId);
  if (!payment || payment.user_id !== userId) {
    return NextResponse.json({ error: "Zahlung nicht gefunden" }, { status: 404 });
  }
  if (!payment.transaction_id) {
    return NextResponse.json({ error: "Keine Transaktion vorhanden" }, { status: 400 });
  }

  const result = await applyPaymentCallback(payment.transaction_id, body.status ?? "finished", { dev: true });
  return NextResponse.json({ result });
}
