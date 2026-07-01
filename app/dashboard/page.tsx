"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import ProtectedShell from "@/components/ProtectedShell";
import TopBar from "@/components/TopBar";
import WelcomeBanner from "@/components/WelcomeBanner";
import PollenPill from "@/components/PollenPill";
import CompassGauge from "@/components/CompassGauge";
import Loading from "@/components/Loading";
import { WarnIcon, LeafIcon, BoxIcon, ChevronRightIcon } from "@/components/icons";
import Link from "next/link";
import type { Level } from "@/lib/regions";

interface PollenResponse {
  region: { id: number; name: string };
  today: { score: number; level: Level; stateLabel: string; worstType: string | null };
  forecast: { day: string; level: Level }[];
  alert: { type: string; label: string; level: Level } | null;
}

interface WindResponse {
  speedKmh: number;
  directionDeg: number;
  directionLabel: string;
}

const DAY_LABELS: Record<string, string> = {
  today: "HEUTE",
  tomorrow: "MORGEN",
  dayafter_to: "ÜBERMORGEN",
};

export default function Dashboard() {
  const accountData = useStore((s) => s.accountData);
  const [pollen, setPollen] = useState<PollenResponse | null>(null);
  const [wind, setWind] = useState<WindResponse | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([apiClient.get("/api/pollen"), apiClient.get("/api/weather")])
      .then(([p, w]) => {
        setPollen(p.data.result);
        setWind(w.data.result);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const cityLabel = accountData.city ? String(accountData.city) : "";
  const todayLabel = new Date().toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
  const displayName = String(accountData.given_name ?? accountData.name ?? accountData.username ?? "");

  return (
    <ProtectedShell requireAccountType="user">
    <div className="native-scroll flex h-full flex-col bg-paper">
      <TopBar brand place={`${cityLabel} · ${todayLabel}`}>
        {displayName && <WelcomeBanner name={displayName} />}
      </TopBar>

      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        {loading && <Loading pageLoading />}

        {!loading && error && (
          <div className="rounded-card border border-clay-600/20 bg-clay-600/10 p-4 text-sm text-clay-800">
            Daten konnten nicht geladen werden. Bitte versuche es später erneut.
          </div>
        )}

        {!loading && pollen && !dismissed && pollen.alert && (
          <div className="flex items-start gap-2.5 rounded-card border border-clay-600/25 bg-clay-600/10 p-3.5">
            <WarnIcon size={20} className="mt-0.5 shrink-0 text-clay-600" />
            <p className="text-[13px] leading-relaxed text-ink-900">
              <strong className="text-clay-800">{pollen.alert.label} heute kritisch.</strong>{" "}
              Antihistaminikum vor dem Rausgehen nicht vergessen.
            </p>
            <button
              onClick={() => setDismissed(true)}
              className="ml-auto font-mono text-ink-900/35"
              aria-label="Schließen"
            >
              ✕
            </button>
          </div>
        )}

        {!loading && pollen && (
          <>
            <div className="flex flex-col items-center gap-1 rounded-card border border-black/5 bg-white px-4 py-6">
              <CompassGauge score={pollen.today.score} />
              <div className="-mt-[108px] font-display text-[52px] font-bold leading-none text-ink-900">
                {pollen.today.score}
              </div>
              <div className="mt-[66px] font-mono text-[11px] uppercase tracking-wide text-ink-900/50">
                Rausgehen-Score
              </div>
              <div className="mt-2.5">
                <PollenPill level={pollen.today.level} label={pollen.today.stateLabel} />
              </div>
            </div>

            <div className="flex gap-2.5">
              {pollen.forecast.map((f) => (
                <div
                  key={f.day}
                  className="flex flex-1 flex-col items-center gap-2 rounded-2xl border border-black/5 bg-white p-3"
                >
                  <span className="font-mono text-[11px] text-ink-900/55">{DAY_LABELS[f.day]}</span>
                  <span
                    className={`flex h-[30px] w-[30px] items-center justify-center rounded-full ${
                      f.level === "low"
                        ? "bg-moss-600/15 text-moss-600"
                        : f.level === "medium"
                          ? "bg-amber-500/20 text-[#92701c]"
                          : "bg-clay-600/15 text-clay-600"
                    }`}
                  >
                    {f.level === "high" ? <WarnIcon size={14} /> : <LeafIcon size={14} />}
                  </span>
                  <PollenPill level={f.level} />
                </div>
              ))}
            </div>

            {wind && (
              <div className="flex items-center gap-3.5 rounded-card border border-black/5 bg-white p-4">
                <div className="relative flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-black/10">
                  <div
                    className="h-0 w-0 origin-[50%_65%] border-x-[5px] border-b-[16px] border-x-transparent border-b-navy-900"
                    style={{ transform: `rotate(${wind.directionDeg}deg)` }}
                  />
                </div>
                <div className="text-[13px]">
                  <div className="font-mono font-medium text-ink-900">
                    {Math.round(wind.speedKmh)} km/h · {wind.directionLabel}
                  </div>
                  <div className="text-xs text-ink-900/55">
                    Wind kann Pollen aus Nachbarregionen heranführen.
                  </div>
                </div>
              </div>
            )}

            {/* <Link
              href="/shop"
              className="flex items-center gap-3 rounded-card border border-black/5 bg-white p-4"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-[#92701c]">
                <BoxIcon size={18} />
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-ink-900">Marktplatz</div>
                <div className="text-xs text-ink-900/50">Regionaler Honig & mehr von lokalen Anbietern</div>
              </div>
              <ChevronRightIcon size={18} className="text-ink-900/30" />
            </Link> */}
          </>
        )}
      </div>
    </div>
    </ProtectedShell>
  );
}
