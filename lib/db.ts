import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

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
  var __pollenkompassDb: Database.Database | undefined;
}

function openDb(): Database.Database {
  const dbPath = process.env.DB_PATH ?? "./data/pollenkompass.sqlite3";
  const resolved = path.isAbsolute(dbPath)
    ? dbPath
    : path.join(/* turbopackIgnore: true */ process.cwd(), dbPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const db = new Database(resolved);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

export const db = globalThis.__pollenkompassDb ?? openDb();
if (process.env.NODE_ENV !== "production") {
  globalThis.__pollenkompassDb = db;
}

let initialized = false;

export function initDb() {
  if (initialized) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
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
    );

    CREATE TABLE IF NOT EXISTS notification_settings (
      id          INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      pollen_type TEXT    NOT NULL,
      threshold   TEXT    NOT NULL DEFAULT 'medium',
      UNIQUE(user_id, pollen_type)
    );

    CREATE TABLE IF NOT EXISTS pollen_daily_snapshots (
      region_id   INTEGER NOT NULL,
      log_date    TEXT    NOT NULL,
      pollen_type TEXT    NOT NULL,
      level       TEXT    NOT NULL,
      PRIMARY KEY (region_id, log_date, pollen_type)
    );

    CREATE TABLE IF NOT EXISTS symptom_logs (
      id        INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
      user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      log_date  TEXT    NOT NULL,
      severity  TEXT    NOT NULL,
      logged_at TEXT    NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, log_date)
    );

    CREATE TABLE IF NOT EXISTS products (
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
    );

    CREATE TABLE IF NOT EXISTS addresses (
      id          TEXT    NOT NULL PRIMARY KEY,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      line1       TEXT    NOT NULL,
      city        TEXT    NOT NULL,
      postal_code TEXT    NOT NULL,
      country     TEXT    NOT NULL DEFAULT 'DE'
    );

    CREATE TABLE IF NOT EXISTS payment_histories (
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
    );
  `);

  initialized = true;
}
