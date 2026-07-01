// DWD Pollenflug-Gefahrenindex — region_id sözlüğü.
// `https://opendata.dwd.de/climate_environment/health/alerts/s31fg.json` canlı
// çağrısından doğrulanmıştır (bkz. proje notları). 12 region_id, bazıları
// partregion_id ile alt bölgelere ayrılıyor (örn. Bayern → 4 partregion).

export const DWD_REGIONS: { id: number; name: string; abbr: string }[] = [
  { id: 10, name: "Schleswig-Holstein und Hamburg", abbr: "SH/HH" },
  { id: 20, name: "Mecklenburg-Vorpommern", abbr: "MV" },
  { id: 30, name: "Niedersachsen und Bremen", abbr: "NI/HB" },
  { id: 40, name: "Nordrhein-Westfalen", abbr: "NRW" },
  { id: 50, name: "Brandenburg und Berlin", abbr: "BB/BE" },
  { id: 60, name: "Sachsen-Anhalt", abbr: "ST" },
  { id: 70, name: "Thüringen", abbr: "TH" },
  { id: 80, name: "Sachsen", abbr: "SN" },
  { id: 90, name: "Hessen", abbr: "HE" },
  { id: 100, name: "Rheinland-Pfalz und Saarland", abbr: "RP/SL" },
  { id: 110, name: "Baden-Württemberg", abbr: "BW" },
  { id: 120, name: "Bayern", abbr: "BY" },
];

// Open-Meteo geocoding "admin1" (Bundesland) -> DWD region_id.
export const BUNDESLAND_TO_REGION_ID: Record<string, number> = {
  "Schleswig-Holstein": 10,
  Hamburg: 10,
  "Mecklenburg-Vorpommern": 20,
  Niedersachsen: 30,
  Bremen: 30,
  "Nordrhein-Westfalen": 40,
  Berlin: 50,
  Brandenburg: 50,
  "Sachsen-Anhalt": 60,
  Thüringen: 70,
  Sachsen: 80,
  Hessen: 90,
  "Rheinland-Pfalz": 100,
  Saarland: 100,
  "Baden-Württemberg": 110,
  Bayern: 120,
};

// DWD içeriğindeki gerçek pollen anahtarları (Almanca, response'taki haliyle).
export const POLLEN_TYPES = [
  "Birke",
  "Erle",
  "Hasel",
  "Graeser",
  "Roggen",
  "Ambrosia",
  "Beifuss",
  "Esche",
] as const;

export type PollenType = (typeof POLLEN_TYPES)[number];

export const POLLEN_LABELS: Record<PollenType, string> = {
  Birke: "Birke",
  Erle: "Erle",
  Hasel: "Hasel",
  Graeser: "Gräser",
  Roggen: "Roggen",
  Ambrosia: "Ambrosia",
  Beifuss: "Beifuß",
  Esche: "Esche",
};

// Harita cartogram grid'indeki hücre sınıfı — bkz. globals.css .region-*
// 121/122, Bayern'in (region_id 120) görsel Nord/Süd ayrımı için sentetik id'lerdir.
export const REGION_GRID_CLASS: Record<number, string> = {
  10: "region-sh",
  20: "region-mv",
  30: "region-ni",
  40: "region-nrw",
  50: "region-bb",
  60: "region-st",
  70: "region-th",
  80: "region-sn",
  90: "region-he",
  100: "region-rp",
  110: "region-bw",
  121: "region-bys",
  122: "region-byn",
};

export const REGION_ABBR: Record<number, string> = {
  10: "SH/HH",
  20: "MV",
  30: "NI/HB",
  40: "NRW",
  50: "BB/BE",
  60: "ST",
  70: "TH",
  80: "SN",
  90: "HE",
  100: "RP/SL",
  110: "BW",
  121: "BY-S",
  122: "BY-N",
};

export type Level = "low" | "medium" | "high";

export const LEVEL_LABELS: Record<Level, string> = {
  low: "Niedrig",
  medium: "Mittel",
  high: "Hoch",
};

/**
 * DWD kodları "0", "0-1", "1", "1-2", "2", "2-3", "3" gibi gelir; legend'daki
 * açıklama metnine göre üç seviyeye indirgenir (id1..id7_desc).
 * "keine"/"geringe" -> low, "mittlere" -> medium, "hohe" -> high.
 */
export function levelFromDescription(desc: string): Level {
  const d = desc.toLowerCase();
  if (d.includes("hohe")) return "high";
  if (d.includes("mittlere")) return "medium";
  return "low";
}

export function buildCodeToLevel(legend: Record<string, string>): Record<string, Level> {
  const map: Record<string, Level> = {};
  for (let i = 1; i <= 7; i++) {
    const code = legend[`id${i}`];
    const desc = legend[`id${i}_desc`];
    if (code !== undefined && desc !== undefined) {
      map[code] = levelFromDescription(desc);
    }
  }
  return map;
}

const LEVEL_RANK: Record<Level, number> = { low: 0, medium: 1, high: 2 };

export function maxLevel(a: Level, b: Level): Level {
  return LEVEL_RANK[a] >= LEVEL_RANK[b] ? a : b;
}
