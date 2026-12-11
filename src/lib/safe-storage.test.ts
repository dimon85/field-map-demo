import { describe, expect, it, vi } from "vitest";
import { createSafeStorage, isQuotaError } from "./safe-storage";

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
