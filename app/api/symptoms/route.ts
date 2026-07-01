import { NextRequest, NextResponse } from "next/server";
import { db, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { getSnapshotLevels } from "@/lib/history";
import type { PollenType } from "@/lib/regions";

export const runtime = "nodejs";

interface SymptomRow {
  log_date: string;
  severity: "good" | "medium" | "bad";
  logged_at: string;
}

const SEVERITY_SCORE: Record<string, number> = { good: 20, medium: 50, bad: 85 };
const LEVEL_SCORE: Record<string, number> = { low: 20, medium: 55, high: 90 };

function lastNDates(n: number): string[] {
  const dates: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export async function GET(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const user = db.prepare<[number], User>("SELECT * FROM users WHERE id = ?").get(userId)!;
  const sensitivities = JSON.parse(user.sensitivities) as PollenType[];
  const dates = lastNDates(7);

  const rows = db
    .prepare<[number, ...string[]], SymptomRow>(
      `SELECT log_date, severity, logged_at FROM symptom_logs WHERE user_id = ? AND log_date IN (${dates.map(() => "?").join(",")})`
    )
    .all(userId, ...dates);
  const bySeverity = new Map(rows.map((r) => [r.log_date, r]));

  const pollenLevels = user.region_id ? getSnapshotLevels(user.region_id, sensitivities, dates) : {};

  const history = dates.map((date) => {
    const symptom = bySeverity.get(date);
    const level = pollenLevels[date] ?? null;
    return {
      date,
      severity: symptom?.severity ?? null,
      symptomScore: symptom ? SEVERITY_SCORE[symptom.severity] : null,
      pollenLevel: level,
      pollenScore: level ? LEVEL_SCORE[level] : null,
    };
  });

  const today = bySeverity.get(dates[dates.length - 1]);

  // Basit korelasyon içgörüsü — yeterli veri birikince gösterilir (DWD geçmiş veri sunmadığından
  // bu geçmiş, kullanıcının bu app'i kullandığı süre boyunca kendi anlık görüntülerimizden oluşur).
  const highDaysWithBad = history.filter((h) => h.pollenLevel === "high" && h.severity === "bad").length;
  const highDaysTotal = history.filter((h) => h.pollenLevel === "high" && h.severity !== null).length;
  const insight =
    highDaysTotal >= 2 && highDaysWithBad / highDaysTotal >= 0.5
      ? `An Tagen mit hoher Pollenbelastung berichtest du überdurchschnittlich oft „Schlecht“.`
      : null;

  return NextResponse.json({
    result: {
      today: today ? { severity: today.severity, loggedAt: today.logged_at } : null,
      history,
      insight,
    },
  });
}

export async function POST(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as { severity: "good" | "medium" | "bad" };
  if (!["good", "medium", "bad"].includes(body.severity)) {
    return NextResponse.json({ error: "Ungültiger Wert" }, { status: 400 });
  }

  const date = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO symptom_logs (user_id, log_date, severity, logged_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, log_date) DO UPDATE SET severity = excluded.severity, logged_at = datetime('now')`
  ).run(userId, date, body.severity);

  return NextResponse.json({ result: { ok: true } });
}
