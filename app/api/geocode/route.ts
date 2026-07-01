import { NextRequest, NextResponse } from "next/server";
import { geocodeCity } from "@/lib/weather";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const q = new URL(request.url).searchParams.get("q");
  if (!q || q.trim().length < 2) {
    return NextResponse.json({ result: { cities: [] } });
  }

  try {
    const cities = await geocodeCity(q.trim());
    return NextResponse.json({ result: { cities } });
  } catch {
    return NextResponse.json({ error: "Geocoding fehlgeschlagen" }, { status: 502 });
  }
}
