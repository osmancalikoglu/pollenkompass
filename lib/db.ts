import { createClient, type Client, type InArgs, type Row } from "@libsql/client";
import fs from "fs";
import path from "path";

export interface User {
  id: number;
  sub: string;
  username: string;
  email: string | null;
  name: string | null;
  given_name: string | null;
  family_name: string | null;
  roles: string;
  account_type: "user" | "business";
  business_name: string | null;
  onboarded: number;
  postal_code: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
  region_id: number | null;
  sensitivities: string;
  push_enabled: number;
  created_at: string;
  updated_at: string;
}

declare global {
  var __pollenkompassDb: Client | undefined;
}

function openDb(): Client {
  // Turso (libSQL) — TURSO_DATABASE_URL boş/tanımsızsa yerel bir dosyaya düşer,
  // böylece lokal geliştirme için gerçek bir Turso hesabı gerekmez.
  const url = process.env.TURSO_DATABASE_URL || "file:./data/pollenkompass.db";
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

  if (url.startsWith("file:")) {
    const filePath = url.slice("file:".length);
    const resolved = path.isAbsolute(filePath)
      ? filePath
      : path.join(/* turbopackIgnore: true */ process.cwd(), filePath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }

  return createClient({ url, authToken });
}

/**
 * Bağlantıyı ilk gerçek sorguda (lazy) açar — modül import edilir edilmez değil.
 * Next.js build'in "Collecting page data" adımı her route dosyasını sadece import
 * eder (çalıştırmaz); bağlantı eagerly açılsaydı, TURSO_DATABASE_URL build-time'da
 * henüz set edilmemişken (çoğu platformda env sadece runtime'da enjekte edilir)
 * yerel dosyaya düşüp `./data` dizini yoksa build'i patlatırdı.
 */
function getDb(): Client {
  if (!globalThis.__pollenkompassDb) {
    globalThis.__pollenkompassDb = openDb();
  }
  return globalThis.__pollenkompassDb;
}

function rowsToObjects<T>(rows: readonly Row[], columns: readonly string[]): T[] {
  return rows.map((row) => {
    const obj: Record<string, unknown> = {};
    for (const col of columns) {
      obj[col] = row[col];
    }
    return obj as T;
  });
}

/** better-sqlite3'ün `.prepare(sql).get(...)` alışkanlığına en yakın async karşılık. */
export async function dbGet<T = Record<string, unknown>>(sql: string, args: InArgs = []): Promise<T | undefined> {
  const res = await getDb().execute({ sql, args });
  if (res.rows.length === 0) return undefined;
  return rowsToObjects<T>(res.rows, res.columns)[0];
}

/** `.prepare(sql).all(...)` karşılığı. */
export async function dbAll<T = Record<string, unknown>>(sql: string, args: InArgs = []): Promise<T[]> {
  const res = await getDb().execute({ sql, args });
  return rowsToObjects<T>(res.rows, res.columns);
}

/** `.prepare(sql).run(...)` karşılığı — INSERT/UPDATE/DELETE için. */
export async function dbRun(
  sql: string,
  args: InArgs = []
): Promise<{ lastInsertRowid: number; changes: number }> {
  const res = await getDb().execute({ sql, args });
  return {
    lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : 0,
    changes: res.rowsAffected,
  };
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
      id           INTEGER      NOT NULL PRIMARY KEY AUTOINCREMENT,
      sub          TEXT         NOT NULL UNIQUE,
      username     TEXT         NOT NULL,
      email        TEXT,
      name         TEXT,
      given_name   TEXT,
      family_name  TEXT,
      roles        TEXT         NOT NULL DEFAULT '["ROLE_USER"]',
      account_type TEXT         NOT NULL DEFAULT 'user',
      business_name TEXT,
      onboarded    INTEGER      NOT NULL DEFAULT 0,
      postal_code  TEXT,
      city         TEXT,
      lat          REAL,
      lon          REAL,
      region_id    INTEGER,
      sensitivities TEXT        NOT NULL DEFAULT '[]',
      push_enabled INTEGER      NOT NULL DEFAULT 1,
      created_at   TEXT         NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT         NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS notification_settings (
      id          INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      pollen_type TEXT    NOT NULL,
      threshold   TEXT    NOT NULL DEFAULT 'medium',
      UNIQUE(user_id, pollen_type)
    )`,
  `CREATE TABLE IF NOT EXISTS pollen_daily_snapshots (
      region_id   INTEGER NOT NULL,
      log_date    TEXT    NOT NULL,
      pollen_type TEXT    NOT NULL,
      level       TEXT    NOT NULL,
      PRIMARY KEY (region_id, log_date, pollen_type)
    )`,
  `CREATE TABLE IF NOT EXISTS symptom_logs (
      id        INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
      user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      log_date  TEXT    NOT NULL,
      severity  TEXT    NOT NULL,
      logged_at TEXT    NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, log_date)
    )`,
  `CREATE TABLE IF NOT EXISTS products (
      id               TEXT    NOT NULL PRIMARY KEY,
      business_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title            TEXT    NOT NULL,
      description      TEXT,
      image_url        TEXT,
      price            REAL    NOT NULL,
      unit             TEXT    NOT NULL DEFAULT 'piece',
      stock_quantity   REAL    NOT NULL DEFAULT 0,
      active           INTEGER NOT NULL DEFAULT 1,
      created_at       TEXT    NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS addresses (
      id          TEXT    NOT NULL PRIMARY KEY,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      line1       TEXT    NOT NULL,
      city        TEXT    NOT NULL,
      postal_code TEXT    NOT NULL,
      country     TEXT    NOT NULL DEFAULT 'DE'
    )`,
  `CREATE TABLE IF NOT EXISTS payment_histories (
      id                       TEXT    NOT NULL PRIMARY KEY,
      user_id                  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id               TEXT    NOT NULL REFERENCES products(id),
      address_id               TEXT,
      quantity                 REAL    NOT NULL,
      status                   TEXT    NOT NULL DEFAULT 'waiting',
      payment_status           TEXT,
      transaction_id           TEXT,
      transaction_request      TEXT,
      transaction_response     TEXT,
      cancel_response          TEXT,
      cancel_callback_response TEXT,
      refund_response          TEXT,
      refund_callback_response TEXT,
      partner_response         TEXT,
      create_date              TEXT NOT NULL DEFAULT (datetime('now')),
      update_date              TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
];

let initPromise: Promise<void> | null = null;

export function initDb(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await getDb().execute("PRAGMA foreign_keys = ON");
      } catch {
        // Uzak Turso bağlantısında pragma desteklenmeyebilir — kritik değil.
      }
      for (const statement of SCHEMA_STATEMENTS) {
        await getDb().execute(statement);
      }
    })();
  }
  return initPromise;
}
