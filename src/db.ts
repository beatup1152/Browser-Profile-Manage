import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function openDb(path = join(process.cwd(), "profile-manager.db")): Database.Database {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

export function runMigrations(db: Database.Database): void {
  const migration = readFileSync(
    join(__dirname, "..", "migrations", "001_init.sql"),
    "utf8"
  );
  db.exec(migration);
}
