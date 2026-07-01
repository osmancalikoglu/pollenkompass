import { NextRequest, NextResponse } from "next/server";
import { getAllRegionsSummary, getDwdMeta } from "@/lib/dwd";
import { POLLEN_TYPES, type PollenType } from "@/lib/regions";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const typeParam = new URL(request.url).searchParams.get("type") as PollenType | null;
  const type = typeParam && POLLEN_TYPES.includes(typeParam) ? typeParam : "Graeser";

  try {
    const [summaries, meta] = await Promise.all([getAllRegionsSummary(type), getDwdMeta()]);
    return NextResponse.json({ result: { type, regions: summaries, meta } });
  } catch {
    return NextResponse.json({ error: "DWD-Daten nicht abrufbar" }, { status: 502 });
  }
}
