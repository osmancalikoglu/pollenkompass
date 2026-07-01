import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { dbGet, dbRun, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { startTransaction } from "@/lib/payment";

export const runtime = "nodejs";

interface ProductRow {
  id: string;
  business_user_id: number;
  title: string;
  price: number;
  unit: string;
  stock_quantity: number;
  active: number;
}

interface CreatePaymentBody {
  productId: string;
  quantity: number; // unit='piece' -> adet, unit='kg' -> kilogram
  addressId?: string;
}

export async function POST(request: NextRequest) {
  await initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as CreatePaymentBody;
  if (!body.productId || !body.quantity || body.quantity <= 0) {
    return NextResponse.json({ success: false, message: "productId und quantity sind erforderlich" }, { status: 400 });
  }

  const user = (await dbGet<User>("SELECT * FROM users WHERE id = ?", [userId]))!;
  const product = await dbGet<ProductRow>("SELECT * FROM products WHERE id = ?", [body.productId]);
  if (!product || !product.active) {
    return NextResponse.json({ success: false, message: "Produkt nicht verfügbar" }, { status: 404 });
  }
  if (product.stock_quantity < body.quantity) {
    return NextResponse.json(
      { success: false, message: `Nicht genug Bestand (verfügbar: ${product.stock_quantity} ${product.unit})` },
      { status: 400 }
    );
  }

  const paymentId = randomUUID();
  const amount = Math.round(product.price * body.quantity * 100) / 100;

  await dbRun(
    `INSERT INTO payment_histories (id, user_id, product_id, address_id, quantity, status)
     VALUES (?, ?, ?, ?, ?, 'waiting')`,
    [paymentId, userId, product.id, body.addressId ?? null, body.quantity]
  );

  try {
    const { transactionId, raw } = await startTransaction({
      paymentId,
      userSub: user.sub,
      amountEuros: amount,
      productTitle: `${product.title} (${body.quantity} ${product.unit})`,
    });

    await dbRun(
      `UPDATE payment_histories SET transaction_id = ?, transaction_response = ?, update_date = datetime('now') WHERE id = ?`,
      [transactionId, JSON.stringify(raw), paymentId]
    );

    return NextResponse.json({ success: true, message: "Transaction id returned", data: paymentId });
  } catch (err) {
    await dbRun(`UPDATE payment_histories SET status = 'error', update_date = datetime('now') WHERE id = ?`, [
      paymentId,
    ]);
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Transaktion fehlgeschlagen" },
      { status: 502 }
    );
  }
}
