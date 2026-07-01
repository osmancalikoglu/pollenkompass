import { buildCodeToLevel, maxLevel, type Level, type PollenType, POLLEN_TYPES } from "./regions";

const DWD_URL = "https://opendata.dwd.de/climate_environment/health/alerts/s31fg.json";
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 saat — DWD günde birkaç kez günceller.

export type DayKey = "today" | "tomorrow" | "dayafter_to";

interface DwdContentEntry {
  region_id: number;
  region_name: string;
  partregion_id: number;
  partregion_name: string;
  Pollen: Partial<Record<PollenType, Record<DayKey, string>>>;
}

interface DwdRawResponse {
  next_update: string;
  last_update: string;
  name: string;
  sender: string;
  legend: Record<string, string>;
  content: DwdContentEntry[];
}

interface DwdCache {
  fetchedAt: number;
  raw: DwdRawResponse;
  codeToLevel: Record<string, Level>;
}

declare global {
  var __pollenkompassDwdCache: DwdCache | undefined;
}

async function fetchDwd(): Promise<DwdCache> {
  const res = await fetch(DWD_URL, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`DWD Pollenflug-Index abrufbar nicht: ${res.status}`);
  }
  const raw = (await res.json()) as DwdRawResponse;
  return {
    fetchedAt: Date.now(),
    raw,
    codeToLevel: buildCodeToLevel(raw.legend),
  };
}

async function getCache(): Promise<DwdCache> {
  const cached = globalThis.__pollenkompassDwdCache;
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }
  const fresh = await fetchDwd();
  globalThis.__pollenkompassDwdCache = fresh;
  return fresh;
}

export interface RegionPollenDay {
  level: Level;
  code: string;
}

export interface RegionPollenResult {
  regionId: number;
  regionName: string;
  lastUpdate: string;
  nextUpdate: string;
  pollen: Partial<Record<PollenType, Record<DayKey, RegionPollenDay>>>;
}

function codeLevel(codeToLevel: Record<string, Level>, code: string | undefined): RegionPollenDay {
  if (!code) return { level: "low", code: "0" };
  return { level: codeToLevel[code] ?? "low", code };
}

/** Bir region_id'nin tüm partregion'larını birleştirir; her polen/gün için en yüksek (kötümser) seviyeyi alır. */
export async function getRegionPollen(regionId: number): Promise<RegionPollenResult> {
  const { raw, codeToLevel } = await getCache();
  const entries = raw.content.filter((c) => c.region_id === regionId);
  const regionName = entries[0]?.region_name ?? "Unbekannt";

  const pollen: RegionPollenResult["pollen"] = {};
  for (const type of POLLEN_TYPES) {
    const days: DayKey[] = ["today", "tomorrow", "dayafter_to"];
    const perDay = {} as Record<DayKey, RegionPollenDay>;
    for (const day of days) {
      let best: RegionPollenDay = { level: "low", code: "0" };
      for (const entry of entries) {
        const code = entry.Pollen[type]?.[day];
        if (code === undefined) continue;
        const candidate = codeLevel(codeToLevel, code);
        best = maxLevel(best.level, candidate.level) === candidate.level ? candidate : best;
      }
      perDay[day] = best;
    }
    pollen[type] = perDay;
  }

  return {
    regionId,
    regionName,
    lastUpdate: raw.last_update,
    nextUpdate: raw.next_update,
    pollen,
  };
}

export interface RegionSummary {
  regionId: number;
  regionName: string;
  today: Level;
  tomorrow: Level;
}

// Bayern (region_id 120) tek bölge olarak gelir ama 4 partregion'a ayrılır.
// Harita için görsel olarak Nord/Süd'e bölüyoruz — DWD'nin partregion isimlerine göre.
const BAYERN_SUED_PARTREGIONS = new Set([121, 122]); // Allgäu/Oberbayern/Bay.Wald, Donauniederungen
const BAYERN_NORD_PARTREGIONS = new Set([123, 124]); // nördl. der Donau, Mainfranken

function summarize(entries: DwdContentEntry[], pollenType: PollenType, codeToLevel: Record<string, Level>) {
  let today: Level = "low";
  let tomorrow: Level = "low";
  for (const entry of entries) {
    const t = codeLevel(codeToLevel, entry.Pollen[pollenType]?.today).level;
    const tm = codeLevel(codeToLevel, entry.Pollen[pollenType]?.tomorrow).level;
    today = maxLevel(today, t);
    tomorrow = maxLevel(tomorrow, tm);
  }
  return { today, tomorrow };
}

/** Harita ekranı için: seçilen polen türüne göre her region_id'nin bugün/yarın seviyesi (Bayern Nord/Süd'e ayrılmış). */
export async function getAllRegionsSummary(pollenType: PollenType): Promise<RegionSummary[]> {
  const { raw, codeToLevel } = await getCache();
  const byRegion = new Map<number, DwdContentEntry[]>();
  for (const entry of raw.content) {
    const list = byRegion.get(entry.region_id) ?? [];
    list.push(entry);
    byRegion.set(entry.region_id, list);
  }

  const summaries: RegionSummary[] = [];
  for (const [regionId, entries] of byRegion) {
    if (regionId === 120) {
      const sued = entries.filter((e) => BAYERN_SUED_PARTREGIONS.has(e.partregion_id));
      const nord = entries.filter((e) => BAYERN_NORD_PARTREGIONS.has(e.partregion_id));
      summaries.push({ regionId: 121, regionName: "Bayern-Süd", ...summarize(sued, pollenType, codeToLevel) });
      summaries.push({ regionId: 122, regionName: "Bayern-Nord", ...summarize(nord, pollenType, codeToLevel) });
      continue;
    }
    summaries.push({ regionId, regionName: entries[0].region_name, ...summarize(entries, pollenType, codeToLevel) });
  }
  return summaries.sort((a, b) => a.regionId - b.regionId);
}

export async function getDwdMeta() {
  const { raw } = await getCache();
  return { lastUpdate: raw.last_update, nextUpdate: raw.next_update, sender: raw.sender };
}
