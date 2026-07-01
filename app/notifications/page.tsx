"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/apiClient";
import ProtectedShell from "@/components/ProtectedShell";
import TopBar from "@/components/TopBar";
import Loading from "@/components/Loading";
import { LeafIcon } from "@/components/icons";
import { POLLEN_LABELS, type PollenType } from "@/lib/regions";

type Threshold = "medium" | "high" | "off";

interface Setting {
  pollenType: PollenType;
  threshold: Threshold;
}

const OPTIONS: { key: Threshold; label: string }[] = [
  { key: "medium", label: "Mittel" },
  { key: "high", label: "Hoch" },
  { key: "off", label: "Aus" },
];

export default function NotificationSettings() {
  const [pushEnabled, setPushEnabled] = useState(true);
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/api/notifications/settings")
      .then((res) => {
        setPushEnabled(res.data.result.pushEnabled);
        setSettings(res.data.result.settings);
      })
      .finally(() => setLoading(false));
  }, []);

  async function togglePush() {
    const next = !pushEnabled;
    setPushEnabled(next);
    await apiClient.put("/api/notifications/settings", { pushEnabled: next });
  }

  async function setThreshold(pollenType: PollenType, threshold: Threshold) {
    setSettings((prev) => prev.map((s) => (s.pollenType === pollenType ? { ...s, threshold } : s)));
    await apiClient.put("/api/notifications/settings", { thresholds: [{ pollenType, threshold }] });
  }

  return (
    <ProtectedShell requireAccountType="user">
    <div className="native-scroll flex h-full flex-col bg-paper">
      <TopBar title="Benachrichtigungen" />

      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        {loading ? (
          <Loading pageLoading />
        ) : (
          <>
            <div className="flex items-center justify-between rounded-card border border-black/5 bg-white p-4">
              <div>
                <div className="text-[14.5px] font-semibold text-ink-900">Push-Benachrichtigungen</div>
                <div className="mt-0.5 text-xs text-ink-900/50">Über die native Funktion der Super-App</div>
              </div>
              <button
                onClick={togglePush}
                className={`relative h-[26px] w-[44px] shrink-0 rounded-pill transition-colors ${
                  pushEnabled ? "bg-amber-500" : "bg-black/15"
                }`}
                aria-pressed={pushEnabled}
                aria-label="Push-Benachrichtigungen"
              >
                <span
                  className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-all ${
                    pushEnabled ? "right-[3px]" : "left-[3px]"
                  }`}
                />
              </button>
            </div>

            <div className="rounded-card border border-black/5 bg-white px-4">
              {settings.map((s, i) => (
                <div
                  key={s.pollenType}
                  className={`flex items-center gap-3 py-3.5 ${i > 0 ? "border-t border-black/5" : ""}`}
                >
                  <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-[#92701c]">
                    <LeafIcon size={14} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ink-900">{POLLEN_LABELS[s.pollenType]}</div>
                    <div className="font-mono text-[11px] text-ink-900/50">
                      {s.threshold === "off" ? "Keine Benachrichtigung" : `Ab ${s.threshold === "high" ? "HOCH" : "MITTEL"} benachrichtigen`}
                    </div>
                  </div>
                  <div className="ml-auto flex gap-1.5">
                    {OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => setThreshold(s.pollenType, opt.key)}
                        className={`rounded-lg border px-2 py-1 font-mono text-[10.5px] ${
                          s.threshold === opt.key
                            ? "border-navy-900 bg-navy-900 text-cream-50"
                            : "border-black/10 text-ink-900/40"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {settings.length === 0 && (
                <p className="py-6 text-center text-sm text-ink-900/40">
                  Keine Pollenart ausgewählt. Passe deine Auswahl im Onboarding an.
                </p>
              )}
            </div>

            <p className="text-[11px] leading-relaxed text-ink-900/45">
              Schwellenwerte gelten je Pollenart, individuell einstellbar für alle im Onboarding ausgewählten
              Allergene.
            </p>
          </>
        )}
      </div>
    </div>
    </ProtectedShell>
  );
}
