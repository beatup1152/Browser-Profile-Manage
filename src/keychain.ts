import { randomBytes } from "node:crypto";

const SERVICE = "browser-profile-manager";

const cache = new Map<string, Buffer>();
const warnedFallbackFor = new Set<string>();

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

function fallbackFromEnv(account: string, envVar: string): Buffer {
  const key = process.env[envVar];
  if (!key) {
    throw new Error(
      `No OS keychain available and ${envVar} is not set. On a desktop with a ` +
        "working keychain this isn't needed; on headless hosts, generate one " +
        `with \`openssl rand -base64 32\` and set it as ${envVar}.`
    );
  }
  if (!warnedFallbackFor.has(account)) {
    console.warn(
      `[browser-profile-manager] OS keychain unavailable — falling back to ` +
        `${envVar} env var for "${account}". This is expected in headless/CI ` +
        "environments but should not happen on an operator's desktop."
    );
    warnedFallbackFor.add(account);
  }
  const buf = Buffer.from(key, "base64");
  if (buf.length !== 32) {
    throw new Error(`${envVar} must decode to 32 bytes.`);
  }
  return buf;
}

/**
 * Returns a 32-byte secret for `account`, sourced from the OS keychain
 * (Windows Credential Manager / macOS Keychain / libsecret on Linux
 * desktops) via keytar. Generates and persists a new secret on first use.
 * Falls back to `envVar` only when no keychain backend is reachable.
 */
export async function getOrCreateSecret(account: string, envVar: string): Promise<Buffer> {
  const cached = cache.get(account);
  if (cached) return cached;

  const keytar = loadKeytar();
  if (!keytar) {
    const key = fallbackFromEnv(account, envVar);
    cache.set(account, key);
    return key;
  }

  try {
    const existing = await keytar.getPassword(SERVICE, account);
    if (existing) {
      const key = Buffer.from(existing, "base64");
      cache.set(account, key);
      return key;
    }

    const generated = randomBytes(32).toString("base64");
    await keytar.setPassword(SERVICE, account, generated);
    const key = Buffer.from(generated, "base64");
    cache.set(account, key);
    return key;
  } catch {
    // keytar loaded but the backend call failed (e.g. no Secret Service / D-Bus session).
    const key = fallbackFromEnv(account, envVar);
    cache.set(account, key);
    return key;
  }
}

export function getOrCreateMasterKey(): Promise<Buffer> {
  return getOrCreateSecret("master-key", "PROFILE_MANAGER_MASTER_KEY");
}

export function getOrCreateSessionSecret(): Promise<Buffer> {
  return getOrCreateSecret("session-secret", "PROFILE_MANAGER_SESSION_SECRET");
}
