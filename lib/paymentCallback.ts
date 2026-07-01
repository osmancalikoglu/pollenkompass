import { db, type User } from "./db";
import { sendChatMessage } from "./chat";

interface PaymentRow {
  id: string;
  user_id: number;
  product_id: string;
  quantity: number;
  status: string;
}

interface ProductRow {
  id: string;
  title: string;
  unit: string;
  stock_quantity: number;
}

/** Provider'dan (webhook veya dev-simulate) gelen sonucu işler: stok düşer + chat bildirimi gönderir. */
export async function applyPaymentCallback(transactionId: string, providerStatus: string, raw: unknown) {
  const payment = db
    .prepare<[string], PaymentRow>("SELECT id, user_id, product_id, quantity, status FROM payment_histories WHERE transaction_id = ?")
    .get(transactionId);
  if (!payment) return { ok: false, reason: "payment_not_found" as const };

  const status = providerStatus === "finished" ? "finished" : providerStatus === "error" ? "error" : payment.status;

  db.prepare(
    `UPDATE payment_histories SET status = ?, payment_status = ?, transaction_response = ?, update_date = datetime('now') WHERE id = ?`
  ).run(status, providerStatus, JSON.stringify(raw), payment.id);

  if (status !== "finished" || payment.status === "finished") {
    // Zaten işlenmiş ya da henüz tamamlanmamış — stok düşme/bildirim tekrar tetiklenmez.
    return { ok: true, status };
  }

  const product = db.prepare<[string], ProductRow>("SELECT * FROM products WHERE id = ?").get(payment.product_id);
  const user = db.prepare<[number], User>("SELECT * FROM users WHERE id = ?").get(payment.user_id);
  if (!product || !user) return { ok: true, status };

  db.prepare("UPDATE products SET stock_quantity = max(0, stock_quantity - ?) WHERE id = ?").run(
    payment.quantity,
    product.id
  );

  await sendChatMessage(
    user.sub,
    "Kauf abgeschlossen",
    `Deine Bestellung „${product.title}“ (${payment.quantity} ${product.unit}) wurde erfolgreich bezahlt. Vielen Dank!`
  );

  return { ok: true, status };
}
