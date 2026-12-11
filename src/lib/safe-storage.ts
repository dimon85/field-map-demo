import type { PersistStorage, StateStorage } from "zustand/middleware";

/** True for "storage is full": the name differs between browsers, older ones only set a code. */
export function isQuotaError(error: unknown): boolean {
  if (!(error instanceof DOMException)) return false;
  return (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    error.code === 22 ||
    error.code === 1014
  );
}

/**
 * Storage that reports a full quota instead of throwing, so the app keeps working in memory.
 * onFull(true) after a write that did not fit, onFull(false) after one that did.
 */
export function createSafeStorage(
  getStorage: () => Storage,
  onFull: (full: boolean) => void,
): StateStorage {
  return {
    getItem: (name) => getStorage().getItem(name),
    setItem: (name, value) => {
      try {
        getStorage().setItem(name, value);
      } catch (error) {
        if (!isQuotaError(error)) throw error;
        onFull(true);
        return;
      }
      onFull(false);
    },
    removeItem: (name) => getStorage().removeItem(name),
  };
}

/**
 * Skips a save when `pick(state)` is the same object as last time, so updates that do not touch
 * persisted data (hover, selection) are not serialised at all. Store updates replace changed
 * objects, so comparing references is enough. Reading or removing forgets the last save.
 */
export function saveOnlyWhenChanged<S>(
  storage: PersistStorage<S>,
  pick: (state: S) => unknown,
): PersistStorage<S> {
  let last: { value: unknown } | null = null;
  return {
    getItem: (name) => {
      last = null;
      return storage.getItem(name);
    },
    setItem: (name, value) => {
      const picked = pick(value.state);
      if (last && last.value === picked) return;
      last = { value: picked };
      return storage.setItem(name, value);
    },
    removeItem: (name) => {
      last = null;
      return storage.removeItem(name);
    },
  };
}
