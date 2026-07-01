"use client";

import { useEffect, useRef, useState } from "react";
import { apiClient } from "@/lib/apiClient";
import ProtectedShell from "@/components/ProtectedShell";
import TopBar from "@/components/TopBar";
import Loading from "@/components/Loading";
import { SparkIcon } from "@/components/icons";

type Severity = "good" | "medium" | "bad";

interface HistoryPoint {
  date: string;
  severity: Severity | null;
  symptomScore: number | null;
  pollenLevel: string | null;
  pollenScore: number | null;
}

interface SymptomsResponse {
  today: { severity: Severity; loggedAt: string } | null;
  history: HistoryPoint[];
  insight: string | null;
}

const SEG: { key: Severity; label: string }[] = [
  { key: "good", label: "Gut" },
  { key: "medium", label: "Mittel" },
  { key: "bad", label: "Schlecht" },
];

const SEG_STYLE: Record<Severity, string> = {
  good: "bg-moss-600 text-white",
  medium: "bg-amber-500 text-navy-950",
  bad: "bg-clay-600 text-white",
};

function DiaryChart({ history }: { history: HistoryPoint[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 300;
    const h = 150;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.height = `${h}px`;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const pad = 22;
    const plotW = w - pad * 2;
    const plotH = h - 36;

    ctx.strokeStyle = "rgba(35,41,31,0.08)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = 12 + (plotH / 3) * i;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(w - pad, y);
      ctx.stroke();
    }

    function plot(vals: (number | null)[], color: string, dash: boolean) {
      const points = vals
        .map((v, i) => (v === null ? null : { x: pad + (plotW / (vals.length - 1)) * i, y: 12 + plotH - (v / 100) * plotH }))
        .filter((p): p is { x: number; y: number } => p !== null);
      if (points.length === 0) return;

      ctx!.beginPath();
      ctx!.setLineDash(dash ? [5, 4] : []);
      points.forEach((p, i) => (i === 0 ? ctx!.moveTo(p.x, p.y) : ctx!.lineTo(p.x, p.y)));
      ctx!.strokeStyle = color;
      ctx!.lineWidth = 2.5;
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      ctx!.stroke();
      ctx!.setLineDash([]);
      points.forEach((p) => {
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx!.fillStyle = color;
        ctx!.fill();
      });
    }

    plot(history.map((h) => h.pollenScore), "#D9A62E", false);
    plot(history.map((h) => h.symptomScore), "#1B2A33", true);

    ctx.font = "500 10px var(--font-mono)";
    ctx.fillStyle = "rgba(35,41,31,0.5)";
    ctx.textAlign = "center";
    history.forEach((h, i) => {
      const x = pad + (plotW / (history.length - 1)) * i;
      const label = new Date(h.date).toLocaleDateString("de-DE", { weekday: "short" }).slice(0, 2);
      ctx!.fillText(label, x, h.date ? 12 + plotH + 18 : 0);
    });
  }, [history]);

  return <canvas ref={canvasRef} className="block w-full" />;
}

export default function Diary() {
  const [data, setData] = useState<SymptomsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function load() {
    apiClient
      .get("/api/symptoms")
      .then((res) => setData(res.data.result))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function log(severity: Severity) {
    setSaving(true);
    try {
      await apiClient.post("/api/symptoms", { severity });
      load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProtectedShell requireAccountType="user">
    <div className="native-scroll flex h-full flex-col bg-paper">
      <TopBar title="Symptomtagebuch" />

      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        {loading || !data ? (
          <Loading pageLoading />
        ) : (
          <>
            <div className="flex flex-col gap-3 rounded-card border border-black/5 bg-white p-4">
              <div className="text-sm font-semibold text-ink-900">Wie fühlst du dich heute?</div>
              <div className="flex gap-1.5 rounded-pill bg-black/5 p-1.5">
                {SEG.map((s) => (
                  <button
                    key={s.key}
                    disabled={saving}
                    onClick={() => log(s.key)}
                    className={`flex-1 rounded-[calc(var(--radius-pill)-3px)] py-2.5 text-[13px] font-semibold ${
                      data.today?.severity === s.key ? SEG_STYLE[s.key] : "text-ink-900/55"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              {data.today && (
                <div className="text-center font-mono text-[11px] text-ink-900/45">
                  Erfasst um {new Date(data.today.loggedAt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}
                </div>
              )}
            </div>

            <div className="rounded-card border border-black/5 bg-white p-4">
              <div className="mb-2 text-sm font-semibold text-ink-900">7-Tage-Verlauf</div>
              <DiaryChart history={data.history} />
              <div className="mt-1.5 flex gap-4">
                <span className="flex items-center gap-1.5 text-[11.5px] text-ink-900/60">
                  <span className="h-[3px] w-3.5 rounded-full bg-amber-500" /> Pollenwert
                </span>
                <span className="flex items-center gap-1.5 text-[11.5px] text-ink-900/60">
                  <span className="h-[3px] w-3.5 rounded-full bg-navy-900" /> Symptomstärke
                </span>
              </div>
            </div>

            {data.insight && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-navy-900/5 p-3.5">
                <SparkIcon size={16} className="mt-0.5 shrink-0 text-navy-900" />
                <p className="text-[12.5px] leading-relaxed text-ink-900">{data.insight}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
    </ProtectedShell>
  );
}
