const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

export interface GeocodeResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  postcodes?: string[];
  admin1?: string; // Bundesland
  countryCode: string;
}

export async function geocodeCity(query: string): Promise<GeocodeResult[]> {
  const url = new URL(GEOCODE_URL);
  url.searchParams.set("name", query);
  url.searchParams.set("count", "6");
  url.searchParams.set("language", "de");
  url.searchParams.set("format", "json");

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Geocoding fehlgeschlagen: ${res.status}`);
  const data = await res.json();

  const results = (data.results ?? []) as Array<{
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    postcodes?: string[];
    admin1?: string;
    country_code: string;
  }>;

  return results
    .filter((r) => r.country_code === "DE")
    .map((r) => ({
      id: r.id,
      name: r.name,
      latitude: r.latitude,
      longitude: r.longitude,
      postcodes: r.postcodes,
      admin1: r.admin1,
      countryCode: r.country_code,
    }));
}

export interface WindNow {
  speedKmh: number;
  directionDeg: number;
  time: string;
}

const DIRECTIONS = ["Nord", "Nordost", "Ost", "Südost", "Süd", "Südwest", "West", "Nordwest"];

export function windDirectionLabel(deg: number): string {
  const idx = Math.round(deg / 45) % 8;
  return DIRECTIONS[idx];
}

export async function getCurrentWind(lat: number, lon: number): Promise<WindNow> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("current", "wind_speed_10m,wind_direction_10m");
  url.searchParams.set("timezone", "Europe/Berlin");

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Wind-Daten nicht abrufbar: ${res.status}`);
  const data = await res.json();

  return {
    speedKmh: data.current.wind_speed_10m,
    directionDeg: data.current.wind_direction_10m,
    time: data.current.time,
  };
}
