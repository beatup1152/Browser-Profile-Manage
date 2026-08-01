import { randomBytes } from "node:crypto";

const SERVICE = "browser-profile-manager";
const ACCOUNT = "master-key";

let cachedKey: Buffer | undefined;
let warnedFallback = false;

type Keytar = typeof import("keytar");

function loadKeytar(): Keytar | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require("keytar") as Keytar;
  } catch {
    // Native module missing or no OS keychain backend available
    // (common on headless Linux/CI without libsecret + a Secret Service daemon).
    return undefined;
  }
}

function fallbackFromEnv(): Buffer {
  const key = process.env.PROFILE_MANAGER_MASTER_KEY;
  if (!key) {
    throw new Error(
      "No OS keychain available and PROFILE_MANAGER_MASTER_KEY is not set. " +
        "On a desktop with a working keychain this isn't needed; on headless " +
        "hosts, generate one with `openssl rand -base64 32` and set it as an env var."
    );
  }
  if (!warnedFallback) {
    console.warn(
      "[browser-profile-manager] OS keychain unavailable — falling back to " +
        "PROFILE_MANAGER_MASTER_KEY env var. This is expected in headless/CI " +
        "environments but should not happen on an operator's desktop."
    );
    warnedFallback = true;
  }
  const buf = Buffer.from(key, "base64");
  if (buf.length !== 32) {
    throw new Error("PROFILE_MANAGER_MASTER_KEY must decode to 32 bytes (AES-256).");
  }
  return buf;
}

/**
 * Returns the AES-256 master key, sourced from the OS keychain (Windows
 * Credential Manager / macOS Keychain / libsecret on Linux desktops) via
 * keytar. Generates and persists a new key on first use. Falls back to
 * PROFILE_MANAGER_MASTER_KEY only when no keychain backend is reachable.
 */
export async function getOrCreateMasterKey(): Promise<Buffer> {
  if (cachedKey) return cachedKey;

  const keytar = loadKeytar();
  if (!keytar) {
    cachedKey = fallbackFromEnv();
    return cachedKey;
  }

  try {
    const existing = await keytar.getPassword(SERVICE, ACCOUNT);
    if (existing) {
      cachedKey = Buffer.from(existing, "base64");
      return cachedKey;
    }

    const generated = randomBytes(32).toString("base64");
    await keytar.setPassword(SERVICE, ACCOUNT, generated);
    cachedKey = Buffer.from(generated, "base64");
    return cachedKey;
  } catch {
    // keytar loaded but the backend call failed (e.g. no Secret Service / D-Bus session).
    cachedKey = fallbackFromEnv();
    return cachedKey;
  }
}
