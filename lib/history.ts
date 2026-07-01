import { dbRun, dbAll } from "./db";
import { maxLevel, type Level, type PollenType } from "./regions";

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * DWD'nin geçmiş veri endpoint'i yok — sadece bugün/yarın/2 gün sonrası döner.
 * Bu yüzden her /api/pollen çağrısında "bugün"ü region bazında kendi DB'mize
 * anlık görüntü olarak kaydediyoruz; zamanla gerçek bir geçmiş oluşuyor.
 */
export async function recordDailySnapshot(regionId: number, levels: Partial<Record<PollenType, Level>>) {
  const date = todayDate();
  const sql = `INSERT INTO pollen_daily_snapshots (region_id, log_date, pollen_type, level)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(region_id, log_date, pollen_type) DO UPDATE SET level = excluded.level`;
  for (const [type, level] of Object.entries(levels)) {
    if (level) await dbRun(sql, [regionId, date, type, level]);
  }
}

interface SnapshotRow {
  log_date: string;
  level: Level;
}

/** Belirtilen tarihler için, kullanıcının hassasiyetleri arasındaki en yüksek (kötümser) seviyeyi döner. */
export async function getSnapshotLevels(
  regionId: number,
  sensitivities: PollenType[],
  dates: string[]
): Promise<Record<string, Level | null>> {
  if (sensitivities.length === 0) return Object.fromEntries(dates.map((d) => [d, null]));

  const typePlaceholders = sensitivities.map(() => "?").join(",");
  const datePlaceholders = dates.map(() => "?").join(",");
  const rows = await dbAll<SnapshotRow>(
    `SELECT log_date, level FROM pollen_daily_snapshots
     WHERE region_id = ? AND pollen_type IN (${typePlaceholders}) AND log_date IN (${datePlaceholders})`,
    [regionId, ...sensitivities, ...dates]
  );

  const byDate: Record<string, Level | null> = Object.fromEntries(dates.map((d) => [d, null]));
  for (const row of rows) {
    const current = byDate[row.log_date];
    byDate[row.log_date] = current ? maxLevel(current, row.level) : row.level;
  }
  return byDate;
}
