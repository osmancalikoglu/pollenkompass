import { NextRequest, NextResponse } from "next/server";
import { db, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import type { PollenType } from "@/lib/regions";

export const runtime = "nodejs";

interface ThresholdRow {
  pollen_type: string;
  threshold: string;
}

export async function GET(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const user = db.prepare<[number], User>("SELECT * FROM users WHERE id = ?").get(userId)!;
  const sensitivities = JSON.parse(user.sensitivities) as PollenType[];

  const rows = db
    .prepare<[number], ThresholdRow>("SELECT pollen_type, threshold FROM notification_settings WHERE user_id = ?")
    .all(userId);
  const thresholdMap = new Map(rows.map((r) => [r.pollen_type, r.threshold]));

  const settings = sensitivities.map((type) => ({
    pollenType: type,
    threshold: thresholdMap.get(type) ?? "medium",
  }));

  return NextResponse.json({ result: { pushEnabled: Boolean(user.push_enabled), settings } });
}

interface PutBody {
  pushEnabled?: boolean;
  thresholds?: { pollenType: string; threshold: "medium" | "high" | "off" }[];
}

export async function PUT(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as PutBody;

  if (typeof body.pushEnabled === "boolean") {
    db.prepare("UPDATE users SET push_enabled = ? WHERE id = ?").run(body.pushEnabled ? 1 : 0, userId);
  }

  if (body.thresholds) {
    const upsert = db.prepare(
      `INSERT INTO notification_settings (user_id, pollen_type, threshold)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id, pollen_type) DO UPDATE SET threshold = excluded.threshold`
    );
    for (const t of body.thresholds) {
      upsert.run(userId, t.pollenType, t.threshold);
    }
  }

  return NextResponse.json({ result: { ok: true } });
}
