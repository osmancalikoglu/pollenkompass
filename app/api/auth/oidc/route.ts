import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const redirectOrigin = url.searchParams.get("redirect_uri") ?? url.searchParams.get("redirect");
  if (!redirectOrigin) {
    return NextResponse.json({ error: "redirect parametresi gerekli" }, { status: 400 });
  }

  const oauthUrl = process.env.OAUTH_URL;
  const clientId = process.env.CLIENT_ID;
  if (!oauthUrl || !clientId) {
    return NextResponse.json({ error: "OAuth yapılandırması eksik" }, { status: 500 });
  }

  // Frontend origin'i alır; IDP'nin bounce edeceği sayfa artık root ("/")'dur.
  const redirectUri = redirectOrigin.replace(/\/$/, "");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    nonce: crypto.randomUUID(),
    scope: process.env.OAUTH_SCOPE ?? "openid",
    response_type: "code",
    response_mode: "query",
  });

  return NextResponse.json({ result: { url: `${oauthUrl}?${params.toString()}` } });
}
