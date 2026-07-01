import { NextRequest, NextResponse } from "next/server";
import { db, initDb, type User } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { BUNDESLAND_TO_REGION_ID } from "@/lib/regions";

export const runtime = "nodejs";

function serializeUser(user: User) {
  return {
    id: user.id,
    sub: user.sub,
    username: user.username,
    email: user.email,
    name: user.name,
    given_name: user.given_name,
    family_name: user.family_name,
    roles: JSON.parse(user.roles),
    account_type: user.account_type,
    business_name: user.business_name,
    onboarded: Boolean(user.onboarded),
    postal_code: user.postal_code,
    city: user.city,
    lat: user.lat,
    lon: user.lon,
    region_id: user.region_id,
    sensitivities: JSON.parse(user.sensitivities),
    push_enabled: Boolean(user.push_enabled),
  };
}

export async function GET(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const user = db.prepare<[number], User>("SELECT * FROM users WHERE id = ?").get(userId);
  if (!user) return NextResponse.json({ error: "Benutzer nicht gefunden" }, { status: 404 });

  return NextResponse.json({ result: { user: serializeUser(user) } });
}

interface OnboardingBody {
  account_type?: "user" | "business";
  business_name?: string;
  city?: string;
  postal_code?: string;
  admin1?: string; // Bundesland — region_id türetmek için
  lat?: number;
  lon?: number;
  sensitivities?: string[];
}

export async function PUT(request: NextRequest) {
  initDb();
  const userId = requireUserId(request);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = (await request.json()) as OnboardingBody;

  const regionId = body.admin1 ? BUNDESLAND_TO_REGION_ID[body.admin1] ?? null : null;

  db.prepare(
    `UPDATE users SET
       account_type = coalesce(?, account_type),
       business_name = coalesce(?, business_name),
       city = coalesce(?, city),
       postal_code = coalesce(?, postal_code),
       lat = coalesce(?, lat),
       lon = coalesce(?, lon),
       region_id = coalesce(?, region_id),
       sensitivities = coalesce(?, sensitivities),
       onboarded = 1,
       updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    body.account_type ?? null,
    body.business_name ?? null,
    body.city ?? null,
    body.postal_code ?? null,
    body.lat ?? null,
    body.lon ?? null,
    regionId,
    body.sensitivities ? JSON.stringify(body.sensitivities) : null,
    userId
  );

  if (body.sensitivities) {
    const insertDefault = db.prepare(
      `INSERT INTO notification_settings (user_id, pollen_type, threshold)
       VALUES (?, ?, 'medium')
       ON CONFLICT(user_id, pollen_type) DO NOTHING`
    );
    for (const pollenType of body.sensitivities) {
      insertDefault.run(userId, pollenType);
    }
  }

  const user = db.prepare<[number], User>("SELECT * FROM users WHERE id = ?").get(userId)!;
  return NextResponse.json({ result: { user: serializeUser(user) } });
}
