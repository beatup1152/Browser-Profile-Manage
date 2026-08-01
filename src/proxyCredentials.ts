import type Database from "better-sqlite3";
import { decryptField, encryptField } from "./crypto";

export interface ProxyInput {
  region: string;
  server: string;
  username: string;
  password: string;
}

export interface ProxyCredentials {
  id: number;
  region: string;
  server: string;
  username: string;
  password: string;
}

export async function createProxy(db: Database.Database, input: ProxyInput): Promise<number> {
  const username = await encryptField(input.username);
  const password = await encryptField(input.password);

  const result = db
    .prepare(
      `INSERT INTO proxies (
         region, server,
         username_ciphertext, username_iv, username_auth_tag,
         password_ciphertext, password_iv, password_auth_tag
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.region,
      input.server,
      username.ciphertext,
      username.iv,
      username.authTag,
      password.ciphertext,
      password.iv,
      password.authTag
    );

  return Number(result.lastInsertRowid);
}

export async function getProxyCredentials(
  db: Database.Database,
  proxyId: number
): Promise<ProxyCredentials> {
  const row = db
    .prepare(
      `SELECT id, region, server,
              username_ciphertext, username_iv, username_auth_tag,
              password_ciphertext, password_iv, password_auth_tag
       FROM proxies WHERE id = ?`
    )
    .get(proxyId) as
    | {
        id: number;
        region: string;
        server: string;
        username_ciphertext: Buffer;
        username_iv: Buffer;
        username_auth_tag: Buffer;
        password_ciphertext: Buffer;
        password_iv: Buffer;
        password_auth_tag: Buffer;
      }
    | undefined;

  if (!row) {
    throw new Error(`No proxy found with id ${proxyId}`);
  }

  return {
    id: row.id,
    region: row.region,
    server: row.server,
    username: await decryptField({
      ciphertext: row.username_ciphertext,
      iv: row.username_iv,
      authTag: row.username_auth_tag,
    }),
    password: await decryptField({
      ciphertext: row.password_ciphertext,
      iv: row.password_iv,
      authTag: row.password_auth_tag,
    }),
  };
}

export function assignProxyToProfile(
  db: Database.Database,
  profileId: number,
  proxyId: number
): void {
  db.prepare(
    `INSERT INTO proxy_assignments (profile_id, proxy_id) VALUES (?, ?)`
  ).run(profileId, proxyId);
}
