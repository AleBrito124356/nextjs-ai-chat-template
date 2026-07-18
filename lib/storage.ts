import { SCHEMA_VERSION, STORAGE_KEY } from "./constants";
import { conversationStoreSchema, type ConversationStore } from "./types";

/**
 * A thin, defensive wrapper around localStorage. Every read is validated with
 * zod and every write guards against the storage being full or unavailable
 * (private mode, disabled cookies, SSR). Nothing here throws.
 */

export function emptyStore(): ConversationStore {
  return { version: SCHEMA_VERSION, conversations: [] };
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

/**
 * Migrate an unknown, possibly older payload up to the current schema. Each
 * schema bump adds a branch here so returning users keep their data.
 */
function migrate(data: unknown): unknown {
  if (!data || typeof data !== "object") return emptyStore();
  const record = data as { version?: number; conversations?: unknown };

  // Pre-versioning payloads: stamp the current version and keep conversations.
  if (typeof record.version !== "number") {
    return {
      version: SCHEMA_VERSION,
      conversations: Array.isArray(record.conversations) ? record.conversations : [],
    };
  }

  // Future example:
  // if (record.version === 1) { data = upgradeV1toV2(record); }

  return data;
}

export function loadStore(): ConversationStore {
  if (!isBrowser()) return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const migrated = migrate(JSON.parse(raw));
    const result = conversationStoreSchema.safeParse(migrated);
    if (!result.success) {
      console.warn(
        "[storage] stored conversations failed validation, starting fresh:",
        result.error.flatten(),
      );
      return emptyStore();
    }
    return result.data;
  } catch (err) {
    console.warn("[storage] could not read conversations:", err);
    return emptyStore();
  }
}

export type SaveResult =
  | { ok: true }
  | { ok: false; reason: "quota" | "unavailable" | "error" };

export function saveStore(store: ConversationStore): SaveResult {
  if (!isBrowser()) return { ok: false, reason: "unavailable" };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return { ok: true };
  } catch (err) {
    if (isQuotaError(err)) return { ok: false, reason: "quota" };
    console.warn("[storage] could not save conversations:", err);
    return { ok: false, reason: "error" };
  }
}

function isQuotaError(err: unknown): boolean {
  if (!(err instanceof DOMException)) return false;
  return (
    err.name === "QuotaExceededError" ||
    err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    err.code === 22
  );
}
