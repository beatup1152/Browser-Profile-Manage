import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { getOrCreateMasterKey } from "./keychain";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

export interface EncryptedField {
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
}

export async function encryptField(plaintext: string): Promise<EncryptedField> {
  const key = await getOrCreateMasterKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return { ciphertext, iv, authTag: cipher.getAuthTag() };
}

export async function decryptField(field: EncryptedField): Promise<string> {
  const key = await getOrCreateMasterKey();
  const decipher = createDecipheriv(ALGORITHM, key, field.iv);
  decipher.setAuthTag(field.authTag);
  const plaintext = Buffer.concat([
    decipher.update(field.ciphertext),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}
