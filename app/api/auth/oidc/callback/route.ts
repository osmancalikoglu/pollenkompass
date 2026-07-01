import { NextRequest, NextResponse } from "next/server";
import { db, initDb, type User } from "@/lib/db";
import { decodeIdpAccessToken, signUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const redirectOrigin = url.searchParams.get("redirect_uri") ?? url.searchParams.get("redirect");

  if (!code || !redirectOrigin) {
    return NextResponse.json({ error: "code ve redirect parametreleri gerekli" }, { status: 400 });
  }

  const otokenUrl = process.env.OTOKEN_URL;
  const clientId = process.env.CLIENT_ID;
  const clientSecret = process.env.CLIENT_SECRET;
  if (!otokenUrl || !clientId || !clientSecret) {
    return NextResponse.json({ error: "OAuth yapılandırması eksik" }, { status: 500 });
  }

  // Step 1'de IDP'ye gönderilenle birebir eşleşmeli — artık root ("/").
  const redirectUri = redirectOrigin.replace(/\/$/, "");

  const tokenRes = await fetch(otokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.json({ error: "Token exchange fehlgeschlagen" }, { status: 502 });
  }

  const tokenJson = (await tokenRes.json()) as { access_token: string };
  const claims = decodeIdpAccessToken(tokenJson.access_token);

  initDb();

  const existing = db
    .prepare<[string, string], User>("SELECT * FROM users WHERE sub = ? OR username = ? LIMIT 1")
    .get(claims.sub, claims.username);

  let user: User;
  if (existing) {
    db.prepare(
      `UPDATE users SET name = ?, email = ?, given_name = ?, family_name = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(claims.name, claims.email, claims.given_name, claims.family_name, existing.id);
    user = db.prepare<[number], User>("SELECT * FROM users WHERE id = ?").get(existing.id)!;
  } else {
    const insertResult = db
      .prepare(
        `INSERT INTO users (sub, username, email, name, given_name, family_name, roles)
         VALUES (?, ?, ?, ?, ?, ?, '["ROLE_USER"]')`
      )
      .run(claims.sub, claims.username, claims.email, claims.name, claims.given_name, claims.family_name);
    user = db.prepare<[number], User>("SELECT * FROM users WHERE id = ?").get(insertResult.lastInsertRowid as number)!;
  }

  const signed = signUser(user);

  return NextResponse.json({
    result: {
      accessToken: signed.access_token,
      user: signed,
    },
  });
}
