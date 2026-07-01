import { dbGet, dbRun, type User } from "./db";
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
  const payment = await dbGet<PaymentRow>(
    "SELECT id, user_id, product_id, quantity, status FROM payment_histories WHERE transaction_id = ?",
    [transactionId]
  );
  if (!payment) return { ok: false, reason: "payment_not_found" as const };

  const status = providerStatus === "finished" ? "finished" : providerStatus === "error" ? "error" : payment.status;

  await dbRun(
    `UPDATE payment_histories SET status = ?, payment_status = ?, transaction_response = ?, update_date = datetime('now') WHERE id = ?`,
    [status, providerStatus, JSON.stringify(raw), payment.id]
  );

  if (status !== "finished" || payment.status === "finished") {
    // Zaten işlenmiş ya da henüz tamamlanmamış — stok düşme/bildirim tekrar tetiklenmez.
    return { ok: true, status };
  }

  const product = await dbGet<ProductRow>("SELECT * FROM products WHERE id = ?", [payment.product_id]);
  const user = await dbGet<User>("SELECT * FROM users WHERE id = ?", [payment.user_id]);
  if (!product || !user) return { ok: true, status };

  await dbRun("UPDATE products SET stock_quantity = max(0, stock_quantity - ?) WHERE id = ?", [
    payment.quantity,
    product.id,
  ]);

  await sendChatMessage(
    user.sub,
    "Kauf abgeschlossen",
    `Deine Bestellung „${product.title}“ (${payment.quantity} ${product.unit}) wurde erfolgreich bezahlt. Vielen Dank!`
  );

  return { ok: true, status };
}
