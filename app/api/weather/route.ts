import { NextRequest, NextResponse } from "next/server";
import { dbGet, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { getCurrentWind, windDirectionLabel } from "@/lib/weather";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  await initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const user = await dbGet<User>("SELECT * FROM users WHERE id = ?", [userId]);
  if (!user?.lat || !user?.lon) {
    return NextResponse.json({ error: "Onboarding nicht abgeschlossen" }, { status: 400 });
  }

  try {
    const wind = await getCurrentWind(user.lat, user.lon);
    return NextResponse.json({
      result: { ...wind, directionLabel: windDirectionLabel(wind.directionDeg) },
    });
  } catch {
    return NextResponse.json({ error: "Wind-Daten nicht abrufbar" }, { status: 502 });
  }
}
