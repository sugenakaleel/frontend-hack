import { SECURE_STORE_KEYS } from '../constants/storageKeys.ts';

export interface SecureKeyValueDriver {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

export interface FirebasePersistenceStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface SecureTokenRepository {
  getAuthToken(): Promise<string | null>;
  setAuthToken(token: string): Promise<void>;
  clearAuthSession(): Promise<void>;
  readonly firebasePersistenceStorage: FirebasePersistenceStorageAdapter;
}

const CHUNK_CHAR_LIMIT = 1800;

/**
 * Converts arbitrary Firebase persistence keys (e.g. `firebase:authUser:AIza...:[DEFAULT]`)
 * into SecureStore-safe keys containing only `[A-Za-z0-9._-]`.
 */
export function sanitizeSecureStoreKey(rawKey: string): string {
  const cleaned = rawKey.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 96);
  let hash = 2166136261;
  for (let i = 0; i < rawKey.length; i += 1) {
    hash ^= rawKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsignedHex = (hash >>> 0).toString(16).padStart(8, '0');
  return `cc_fb.${cleaned}.${unsignedHex}`;
}

export function createSecureTokenRepository(driver: SecureKeyValueDriver): SecureTokenRepository {
  async function readManifest(): Promise<string[]> {
    const raw = await driver.getItem(SECURE_STORE_KEYS.FIREBASE_KEYS_MANIFEST);
    if (!raw) {
      return [];
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  }

  async function writeManifest(baseKeys: readonly string[]): Promise<void> {
    if (baseKeys.length === 0) {
      await driver.deleteItem(SECURE_STORE_KEYS.FIREBASE_KEYS_MANIFEST);
      return;
    }
    await driver.setItem(
      SECURE_STORE_KEYS.FIREBASE_KEYS_MANIFEST,
      JSON.stringify(Array.from(new Set(baseKeys))),
    );
  }

  async function writeChunked(baseSafeKey: string, value: string): Promise<void> {
    await removeChunked(baseSafeKey);
    const totalChunks = Math.max(1, Math.ceil(value.length / CHUNK_CHAR_LIMIT));
    const writes: Promise<void>[] = [];
    for (let idx = 0; idx < totalChunks; idx += 1) {
      const slice = value.slice(idx * CHUNK_CHAR_LIMIT, (idx + 1) * CHUNK_CHAR_LIMIT);
      writes.push(driver.setItem(`${baseSafeKey}.c${idx}`, slice));
    }
    await Promise.all(writes);
    await driver.setItem(`${baseSafeKey}.meta`, String(totalChunks));

    const manifest = await readManifest();
    if (!manifest.includes(baseSafeKey)) {
      manifest.push(baseSafeKey);
      await writeManifest(manifest);
    }
  }

  async function readChunked(baseSafeKey: string): Promise<string | null> {
    const meta = await driver.getItem(`${baseSafeKey}.meta`);
    if (!meta) {
      return null;
    }
    const totalChunks = Number.parseInt(meta, 10);
    if (!Number.isFinite(totalChunks) || totalChunks < 1 || totalChunks > 64) {
      return null;
    }
    const parts = await Promise.all(
      Array.from({ length: totalChunks }, (_, idx) => driver.getItem(`${baseSafeKey}.c${idx}`)),
    );
    if (parts.some((part) => part === null)) {
      return null;
    }
    return parts.join('');
  }

  async function removeChunked(baseSafeKey: string): Promise<void> {
    const meta = await driver.getItem(`${baseSafeKey}.meta`);
    const totalChunks = meta ? Number.parseInt(meta, 10) : 0;
    const deletions: Promise<void>[] = [driver.deleteItem(`${baseSafeKey}.meta`)];
    if (Number.isFinite(totalChunks) && totalChunks > 0 && totalChunks <= 64) {
      for (let idx = 0; idx < totalChunks; idx += 1) {
        deletions.push(driver.deleteItem(`${baseSafeKey}.c${idx}`));
      }
    }
    await Promise.all(deletions);
  }

  const firebasePersistenceStorage: FirebasePersistenceStorageAdapter = {
    async getItem(key: string): Promise<string | null> {
      return readChunked(sanitizeSecureStoreKey(key));
    },
    async setItem(key: string, value: string): Promise<void> {
      await writeChunked(sanitizeSecureStoreKey(key), value);
    },
    async removeItem(key: string): Promise<void> {
      const safeKey = sanitizeSecureStoreKey(key);
      await removeChunked(safeKey);
      const manifest = await readManifest();
      if (manifest.includes(safeKey)) {
        await writeManifest(manifest.filter((k) => k !== safeKey));
      }
    },
  };

  return {
    firebasePersistenceStorage,

    async getAuthToken(): Promise<string | null> {
      return readChunked(SECURE_STORE_KEYS.AUTH_ID_TOKEN);
    },

    async setAuthToken(token: string): Promise<void> {
      const trimmed = token.trim();
      if (!trimmed) {
        await removeChunked(SECURE_STORE_KEYS.AUTH_ID_TOKEN);
        return;
      }
      await writeChunked(SECURE_STORE_KEYS.AUTH_ID_TOKEN, trimmed);
    },

    async clearAuthSession(): Promise<void> {
      const manifest = await readManifest();
      await Promise.all([
        removeChunked(SECURE_STORE_KEYS.AUTH_ID_TOKEN),
        driver.deleteItem(SECURE_STORE_KEYS.AUTH_SESSION_META),
        ...manifest.map((safeKey) => removeChunked(safeKey)),
      ]);
      await driver.deleteItem(SECURE_STORE_KEYS.FIREBASE_KEYS_MANIFEST);
    },
  };
}
