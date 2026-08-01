import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type Database from "better-sqlite3";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number
) => Promise<Buffer>;

const KEY_LENGTH = 64;
// Well-formed but unusable placeholder, checked when no operator matches the
// given email — keeps login timing similar for existing vs. nonexistent accounts.
const DUMMY_HASH = `${"00".repeat(16)}:${"00".repeat(KEY_LENGTH)}`;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, KEY_LENGTH);
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const derived = await scryptAsync(password, salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export interface Operator {
  id: number;
  name: string;
  email: string;
}

export function createOperator(
  db: Database.Database,
  name: string,
  email: string,
  passwordHash: string
): number {
  const result = db
    .prepare(`INSERT INTO operators (name, email, password_hash) VALUES (?, ?, ?)`)
    .run(name, email, passwordHash);
  return Number(result.lastInsertRowid);
}

export async function verifyOperatorLogin(
  db: Database.Database,
  email: string,
  password: string
): Promise<Operator | null> {
  const row = db
    .prepare(`SELECT id, name, email, password_hash FROM operators WHERE email = ?`)
    .get(email) as
    | { id: number; name: string; email: string; password_hash: string }
    | undefined;

  const hashToCheck = row?.password_hash || DUMMY_HASH;
  const passwordOk = await verifyPassword(password, hashToCheck);

  if (!row || !passwordOk) return null;
  return { id: row.id, name: row.name, email: row.email };
}
