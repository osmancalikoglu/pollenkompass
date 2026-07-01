import { NextRequest, NextResponse } from "next/server";
import { dbGet, dbAll, dbRun, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import type { PollenType } from "@/lib/regions";

export const runtime = "nodejs";

interface ThresholdRow {
  pollen_type: string;
  threshold: string;
}

export async function GET(request: NextRequest) {
  await initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const user = (await dbGet<User>("SELECT * FROM users WHERE id = ?", [userId]))!;
  const sensitivities = JSON.parse(user.sensitivities) as PollenType[];

  const rows = await dbAll<ThresholdRow>(
    "SELECT pollen_type, threshold FROM notification_settings WHERE user_id = ?",
    [userId]
  );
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
  await initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as PutBody;

  if (typeof body.pushEnabled === "boolean") {
    await dbRun("UPDATE users SET push_enabled = ? WHERE id = ?", [body.pushEnabled ? 1 : 0, userId]);
  }

  if (body.thresholds) {
    const sql = `INSERT INTO notification_settings (user_id, pollen_type, threshold)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id, pollen_type) DO UPDATE SET threshold = excluded.threshold`;
    for (const t of body.thresholds) {
      await dbRun(sql, [userId, t.pollenType, t.threshold]);
    }
  }

  return NextResponse.json({ result: { ok: true } });
}
