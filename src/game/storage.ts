const memoryStorage = new Map<string, string>();

export const storage = {
  get(key: string): string | null {
    try {
      return globalThis.localStorage.getItem(key) ?? memoryStorage.get(key) ?? null;
    } catch {
      return memoryStorage.get(key) ?? null;
    }
  },

  set(key: string, value: string): void {
    memoryStorage.set(key, value);
    try {
      globalThis.localStorage.setItem(key, value);
    } catch {
      // The in-memory copy keeps storage available for this session.
    }
  },

  remove(key: string): void {
    memoryStorage.delete(key);
    try {
      globalThis.localStorage.removeItem(key);
    } catch {
      // The in-memory copy has already been removed.
    }
  },
};
