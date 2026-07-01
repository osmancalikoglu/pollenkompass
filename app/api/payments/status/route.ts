import { NextRequest, NextResponse } from "next/server";
import { db, initDb } from "@/lib/db";
import { requireUserId } from "@/lib/auth";

export const runtime = "nodejs";

interface PaymentRow {
  id: string;
  user_id: number;
  status: string;
}

export async function GET(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ success: false, message: "Nicht angemeldet" }, { status: 401 });

  const paymentId = new URL(request.url).searchParams.get("paymentId");
  if (!paymentId) {
    return NextResponse.json({ success: false, message: "paymentId erforderlich" }, { status: 400 });
  }

  const row = db.prepare<[string], PaymentRow>("SELECT id, user_id, status FROM payment_histories WHERE id = ?").get(paymentId);
  if (!row || row.user_id !== userId) {
    return NextResponse.json({ success: false, message: "Zahlung nicht gefunden" }, { status: 404 });
  }

  return NextResponse.json({ success: true, message: "Transaction status retrieved successfully", data: row.status });
}
