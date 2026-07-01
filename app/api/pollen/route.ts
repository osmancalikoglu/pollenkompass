import { NextRequest, NextResponse } from "next/server";
import { dbGet, dbAll, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { getRegionPollen, type DayKey } from "@/lib/dwd";
import { computeDayScore, scoreStateLabel, scoreStateLevel } from "@/lib/score";
import { POLLEN_LABELS, POLLEN_TYPES, type PollenType } from "@/lib/regions";
import { recordDailySnapshot } from "@/lib/history";

export const runtime = "nodejs";

interface ThresholdRow {
  pollen_type: string;
  threshold: string;
}

const LEVEL_RANK: Record<string, number> = { low: 0, medium: 1, high: 2 };

export async function GET(request: NextRequest) {
  await initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const user = await dbGet<User>("SELECT * FROM users WHERE id = ?", [userId]);
  if (!user) return NextResponse.json({ error: "Benutzer nicht gefunden" }, { status: 404 });
  if (!user.region_id) {
    return NextResponse.json({ error: "Onboarding nicht abgeschlossen" }, { status: 400 });
  }

  const sensitivities = JSON.parse(user.sensitivities) as PollenType[];
  const region = await getRegionPollen(user.region_id);

  await recordDailySnapshot(
    user.region_id,
    Object.fromEntries(POLLEN_TYPES.map((t) => [t, region.pollen[t]?.today?.level])) as Partial<
      Record<PollenType, "low" | "medium" | "high">
    >
  );

  const days: DayKey[] = ["today", "tomorrow", "dayafter_to"];
  const dayResults = days.map((day) => {
    const inputs = sensitivities.map((type) => ({
      type,
      level: region.pollen[type]?.[day]?.level ?? ("low" as const),
    }));
    const scored = computeDayScore(inputs);
    return { day, ...scored };
  });

  const today = dayResults[0];

  const thresholds = await dbAll<ThresholdRow>(
    "SELECT pollen_type, threshold FROM notification_settings WHERE user_id = ?",
    [userId]
  );
  const thresholdMap = new Map(thresholds.map((t) => [t.pollen_type, t.threshold]));

  let alert: { type: PollenType; label: string; level: string } | null = null;
  if (user.push_enabled) {
    for (const type of sensitivities) {
      const threshold = thresholdMap.get(type) ?? "medium";
      if (threshold === "off") continue;
      const level = region.pollen[type]?.today?.level ?? "low";
      if (LEVEL_RANK[level] >= LEVEL_RANK[threshold]) {
        if (!alert || LEVEL_RANK[level] > LEVEL_RANK[alert.level]) {
          alert = { type, label: POLLEN_LABELS[type], level };
        }
      }
    }
  }

  return NextResponse.json({
    result: {
      region: { id: region.regionId, name: region.regionName },
      lastUpdate: region.lastUpdate,
      today: {
        score: today.score,
        level: scoreStateLevel(today.score),
        stateLabel: scoreStateLabel(today.score),
        worstType: today.worstType ? POLLEN_LABELS[today.worstType] : null,
      },
      forecast: dayResults.map((d) => ({ day: d.day, level: d.worstLevel })),
      alert,
      detail: sensitivities.map((type) => ({
        type,
        label: POLLEN_LABELS[type],
        today: region.pollen[type]?.today?.level ?? "low",
        tomorrow: region.pollen[type]?.tomorrow?.level ?? "low",
      })),
    },
  });
}
