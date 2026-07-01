import { NextRequest, NextResponse } from "next/server";
import { db, initDb } from "@/lib/db";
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
}

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/products/[id]">) {
  initDb();
  const { id } = await ctx.params;
  const product = db
    .prepare<[string], ProductRow & { business_name: string | null }>(
      `SELECT p.*, u.business_name FROM products p JOIN users u ON u.id = p.business_user_id WHERE p.id = ?`
    )
    .get(id);
  if (!product) return NextResponse.json({ error: "Produkt nicht gefunden" }, { status: 404 });
  return NextResponse.json({ result: { product } });
}

interface PatchBody {
  title?: string;
  description?: string;
  price?: number;
  stockQuantity?: number;
  active?: boolean;
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/products/[id]">) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { id } = await ctx.params;
  const product = db.prepare<[string], ProductRow>("SELECT * FROM products WHERE id = ?").get(id);
  if (!product) return NextResponse.json({ error: "Produkt nicht gefunden" }, { status: 404 });
  if (product.business_user_id !== userId) {
    return NextResponse.json({ error: "Kein Zugriff" }, { status: 403 });
  }

  const body = (await request.json()) as PatchBody;
  db.prepare(
    `UPDATE products SET
       title = coalesce(?, title),
       description = coalesce(?, description),
       price = coalesce(?, price),
       stock_quantity = coalesce(?, stock_quantity),
       active = coalesce(?, active)
     WHERE id = ?`
  ).run(
    body.title ?? null,
    body.description ?? null,
    body.price ?? null,
    body.stockQuantity ?? null,
    body.active === undefined ? null : body.active ? 1 : 0,
    id
  );

  const updated = db.prepare<[string], ProductRow>("SELECT * FROM products WHERE id = ?").get(id);
  return NextResponse.json({ result: { product: updated } });
}
