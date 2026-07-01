import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { dbGet, dbAll, dbRun, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";

export const runtime = "nodejs";

interface ProductRow {
  id: string;
  business_user_id: number;
  title: string;
  description: string | null;
  image_url: string | null;
  price: number;
  unit: string;
  stock_quantity: number;
  active: number;
  created_at: string;
  business_name: string | null;
}

export async function GET(request: NextRequest) {
  await initDb();
  const mine = new URL(request.url).searchParams.get("mine");

  if (mine) {
    const userId = requireUserId(request);
    if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
    const rows = await dbAll<ProductRow>(
      `SELECT p.*, u.business_name FROM products p JOIN users u ON u.id = p.business_user_id
       WHERE p.business_user_id = ? ORDER BY p.created_at DESC`,
      [userId]
    );
    return NextResponse.json({ result: { products: rows } });
  }

  const rows = await dbAll<ProductRow>(
    `SELECT p.*, u.business_name FROM products p JOIN users u ON u.id = p.business_user_id
     WHERE p.active = 1 AND p.stock_quantity > 0 ORDER BY p.created_at DESC`
  );
  return NextResponse.json({ result: { products: rows } });
}

interface CreateBody {
  title: string;
  description?: string;
  imageUrl?: string;
  price: number;
  unit: "piece" | "kg";
  stockQuantity: number;
}

export async function POST(request: NextRequest) {
  await initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const user = await dbGet<User>("SELECT * FROM users WHERE id = ?", [userId]);
  if (user?.account_type !== "business") {
    return NextResponse.json({ error: "Nur für Unternehmen" }, { status: 403 });
  }

  const body = (await request.json()) as CreateBody;
  if (!body.title || !body.price || !body.unit || body.stockQuantity === undefined) {
    return NextResponse.json({ error: "Pflichtfelder fehlen" }, { status: 400 });
  }

  const id = randomUUID();
  await dbRun(
    `INSERT INTO products (id, business_user_id, title, description, image_url, price, unit, stock_quantity)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, body.title, body.description ?? null, body.imageUrl ?? null, body.price, body.unit, body.stockQuantity]
  );

  const product = await dbGet<ProductRow>("SELECT * FROM products WHERE id = ?", [id]);
  return NextResponse.json({ result: { product } }, { status: 201 });
}
