"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiClient } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import { POLLEN_TYPES, POLLEN_LABELS, type PollenType } from "@/lib/regions";
import { CheckIcon, LeafIcon, LogoMark, PinIcon } from "@/components/icons";
import Loading from "@/components/Loading";

interface CityResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  postcodes?: string[];
  admin1?: string;
}

export default function Onboarding() {
  const router = useRouter();
  const accountData = useStore((s) => s.accountData);
  const setAccountData = useStore((s) => s.setAccountData);

  const [checking, setChecking] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CityResult[]>([]);
  const [selectedCity, setSelectedCity] = useState<CityResult | null>(null);
  const [sensitivities, setSensitivities] = useState<Set<PollenType>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("access-token") : null;
    if (!token) {
      router.replace("/");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmalige, client-only Token-Prüfung beim Mount
    setChecking(false);
  }, [router]);

  useEffect(() => {
    if (query.trim().length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Debounce-Guard, kein async-Vorgang nötig
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await apiClient.get("/api/geocode", { params: { q: query } });
        setResults(res.data.result.cities);
      } catch {
        setResults([]);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [query]);

  const displayName = useMemo(
    () => accountData.given_name ?? accountData.name ?? accountData.username ?? "Nutzer",
    [accountData]
  );

  function toggleSensitivity(type: PollenType) {
    setSensitivities((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  async function handleSubmit() {
    if (!selectedCity) {
      setError("Bitte wähle deinen Ort aus der Liste.");
      return;
    }
    if (sensitivities.size === 0) {
      setError("Bitte wähle mindestens eine Pollenart aus.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.put("/api/profile", {
        account_type: "user",
        city: selectedCity.name,
        postal_code: selectedCity.postcodes?.[0] ?? "",
        admin1: selectedCity.admin1,
        lat: selectedCity.latitude,
        lon: selectedCity.longitude,
        sensitivities: Array.from(sensitivities),
      });
      setAccountData({ ...res.data.result.user, onboarded: true });
      router.replace("/dashboard");
    } catch {
      setError("Speichern fehlgeschlagen. Bitte versuche es erneut.");
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) return <Loading pageLoading />;

  return (
    <div className="native-scroll flex h-full flex-col bg-paper">
      <div className="flex flex-1 flex-col gap-6 px-5 pb-28" style={{ paddingTop: "calc(var(--safe-top) + 24px)" }}>
        <div className="flex justify-center">
          <div
            className="flex h-[72px] w-[72px] items-center justify-center rounded-[18px] bg-navy-950 shadow-lg"
            aria-hidden
          >
            <LogoMark size={30} />
          </div>
        </div>

        <div className="text-center">
          <h1 className="font-display text-[27px] font-bold leading-tight text-ink-900">
            Willkommen bei
            <br />
            Pollenkompass
          </h1>
          <p className="mt-2 text-[13.5px] text-ink-900/60">
            Dein persönlicher Guide für Tage mit Heuschnupfen.
          </p>
        </div>

        <div className="mx-auto flex items-center gap-2 rounded-pill bg-moss-600/12 px-3.5 py-2 text-[12.5px] font-semibold text-moss-600">
          <CheckIcon size={14} />
          Angemeldet als {displayName}
        </div>

        <div>
          <label className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink-900">
            <PinIcon size={15} /> Wo wohnst du?
          </label>
          <input
            className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-base text-ink-900 outline-none focus:border-amber-500"
            placeholder="Stadt oder Postleitzahl"
            value={selectedCity ? `${selectedCity.postcodes?.[0] ?? ""} · ${selectedCity.name}` : query}
            onChange={(e) => {
              setSelectedCity(null);
              setQuery(e.target.value);
            }}
          />
          {results.length > 0 && !selectedCity && (
            <div className="mt-2 overflow-hidden rounded-2xl border border-black/10 bg-white">
              {results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedCity(r);
                    setResults([]);
                  }}
                  className="flex w-full items-center justify-between border-b border-black/5 px-3.5 py-2.5 text-left text-[13.5px] last:border-b-0 hover:bg-cream-50"
                >
                  <span>{r.name}</span>
                  <span className="font-mono text-xs text-ink-900/45">{r.admin1}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 text-sm font-semibold text-ink-900">Worauf reagierst du?</div>
          <div className="flex flex-wrap gap-2">
            {POLLEN_TYPES.map((type) => {
              const on = sensitivities.has(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleSensitivity(type)}
                  className={`flex items-center gap-1.5 rounded-pill border px-3.5 py-2 text-[13px] font-semibold ${
                    on
                      ? "border-amber-500 bg-amber-500 text-navy-950"
                      : "border-black/10 bg-white text-ink-900"
                  }`}
                >
                  {on && <LeafIcon size={13} />}
                  {POLLEN_LABELS[type]}
                </button>
              );
            })}
          </div>
        </div>

        {error && <p className="text-center text-sm font-medium text-clay-600">{error}</p>}

        <p className="text-center text-xs text-ink-900/40">
          Unternehmen?{" "}
          <Link href="/business/onboarding" className="font-semibold text-navy-900 underline">
            Hier registrieren
          </Link>
        </p>
      </div>

      <div className="sticky bottom-0 bg-gradient-to-t from-paper via-paper/95 to-transparent px-5 pb-6 pt-3">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full rounded-pill bg-amber-500 py-4 text-[15px] font-semibold text-navy-950 shadow-lg shadow-amber-500/30 disabled:opacity-60"
        >
          {submitting ? "Wird gespeichert…" : "Kompass einrichten"}
        </button>
      </div>
    </div>
  );
}
