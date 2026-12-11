import { describe, expect, it, vi } from "vitest";
import { createSafeStorage, isQuotaError, saveOnlyWhenChanged } from "./safe-storage";

function failingStorage(error: unknown): Storage {
  const storage = { ...localStorage, getItem: () => null, removeItem: () => {} } as unknown as Storage;
  storage.setItem = () => {
    throw error;
  };
  return storage;
}

describe("isQuotaError", () => {
  it("recognises the quota error under each browser's name and code", () => {
    expect(isQuotaError(new DOMException("full", "QuotaExceededError"))).toBe(true);
    expect(isQuotaError(new DOMException("full", "NS_ERROR_DOM_QUOTA_REACHED"))).toBe(true);
    expect(isQuotaError(new DOMException("other", "SecurityError"))).toBe(false);
    expect(isQuotaError(new Error("QuotaExceededError"))).toBe(false);
  });
});

describe("createSafeStorage", () => {
  it("reports a full quota instead of throwing", () => {
    const onFull = vi.fn();
    const storage = createSafeStorage(() => failingStorage(new DOMException("full", "QuotaExceededError")), onFull);
    expect(() => storage.setItem("key", "value")).not.toThrow();
    expect(onFull).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("reports room again after a write that fits", () => {
    localStorage.clear();
    const onFull = vi.fn();
    createSafeStorage(() => localStorage, onFull).setItem("key", "value");
    expect(localStorage.getItem("key")).toBe("value");
    expect(onFull).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("rethrows errors that are not about the quota", () => {
    const onFull = vi.fn();
    const storage = createSafeStorage(() => failingStorage(new DOMException("denied", "SecurityError")), onFull);
    expect(() => storage.setItem("key", "value")).toThrow("denied");
    expect(onFull).not.toHaveBeenCalled();
  });
});

describe("saveOnlyWhenChanged", () => {
  function setup() {
    const inner = { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() };
    const storage = saveOnlyWhenChanged<{ fields: number[] }>(inner, (s) => s.fields);
    return { inner, storage };
  }

  it("skips a save when the picked value is the same object", () => {
    const { inner, storage } = setup();
    const fields = [1];
    storage.setItem("key", { state: { fields }, version: 1 });
    storage.setItem("key", { state: { fields }, version: 1 });
    expect(inner.setItem).toHaveBeenCalledOnce();

    storage.setItem("key", { state: { fields: [1] }, version: 1 });
    expect(inner.setItem).toHaveBeenCalledTimes(2);
  });

  it("saves again after a read or a removal", () => {
    const { inner, storage } = setup();
    const fields = [1];
    storage.setItem("key", { state: { fields }, version: 1 });
    storage.removeItem("key");
    storage.setItem("key", { state: { fields }, version: 1 });
    storage.getItem("key");
    storage.setItem("key", { state: { fields }, version: 1 });
    expect(inner.setItem).toHaveBeenCalledTimes(3);
  });
});
