"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/apiClient";
import ProtectedShell from "@/components/ProtectedShell";
import TopBar from "@/components/TopBar";
import PollenPill from "@/components/PollenPill";
import Loading from "@/components/Loading";
import { POLLEN_TYPES, POLLEN_LABELS, REGION_GRID_CLASS, REGION_ABBR, type Level, type PollenType } from "@/lib/regions";

interface RegionSummary {
  regionId: number;
  regionName: string;
  today: Level;
  tomorrow: Level;
}

const LEVEL_BG: Record<Level, string> = {
  low: "bg-moss-600/25",
  medium: "bg-amber-500/30",
  high: "bg-clay-600/25",
};

export default function MapScreen() {
  const [type, setType] = useState<PollenType>("Graeser");
  const [regions, setRegions] = useState<RegionSummary[]>([]);
  const [selected, setSelected] = useState<RegionSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/api/pollen/regions", { params: { type } })
      .then((res) => {
        setRegions(res.data.result.regions);
        setSelected(null);
      })
      .finally(() => setLoading(false));
  }, [type]);

  return (
    <ProtectedShell requireAccountType="user">
    <div className="native-scroll flex h-full flex-col bg-paper">
      <TopBar title="Karte" />

      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {POLLEN_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`shrink-0 rounded-pill border px-3.5 py-2 text-[13px] font-semibold ${
                t === type ? "border-amber-500 bg-amber-500 text-navy-950" : "border-black/10 bg-white text-ink-900"
              }`}
            >
              {POLLEN_LABELS[t]}
            </button>
          ))}
        </div>

        {loading ? (
          <Loading pageLoading />
        ) : (
          <>
            <div className="cartogram">
              {regions.map((r) => (
                <button
                  key={r.regionId}
                  onClick={() => setSelected(r)}
                  className={`${REGION_GRID_CLASS[r.regionId] ?? ""} ${LEVEL_BG[r.today]} flex flex-col items-center justify-center rounded-lg border-2 ${
                    selected?.regionId === r.regionId ? "border-navy-900 scale-[1.05]" : "border-transparent"
                  } transition-transform`}
                >
                  <span className="font-mono text-[11px] font-medium text-ink-900">
                    {REGION_ABBR[r.regionId] ?? r.regionName}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <span className="flex items-center gap-1.5 text-xs text-ink-900/65">
                <span className="h-2.5 w-2.5 rounded-full bg-moss-600" /> Niedrig
              </span>
              <span className="flex items-center gap-1.5 text-xs text-ink-900/65">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Mittel
              </span>
              <span className="flex items-center gap-1.5 text-xs text-ink-900/65">
                <span className="h-2.5 w-2.5 rounded-full bg-clay-600" /> Hoch
              </span>
            </div>

            {selected && (
              <div className="flex items-center justify-between gap-2.5 rounded-card border border-black/5 bg-white p-4">
                <div>
                  <div className="text-[14.5px] font-semibold text-ink-900">{selected.regionName}</div>
                  <div className="font-mono text-[10.5px] uppercase tracking-wide text-ink-900/50">
                    {POLLEN_LABELS[type]} · morgen: {selected.tomorrow}
                  </div>
                </div>
                <PollenPill level={selected.today} />
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-ink-900/45">
              Regionen vereinfacht dargestellt, entsprechend den DWD-Referenzgebieten (region_id). Daten: Deutscher
              Wetterdienst.
            </p>
          </>
        )}
      </div>
    </div>
    </ProtectedShell>
  );
}
