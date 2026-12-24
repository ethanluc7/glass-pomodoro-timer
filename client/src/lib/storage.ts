export const STORAGE_ERROR = "pomofocus-storage-error";

// Keep the current tab usable if file: storage is blocked or the quota is full.
const unsaved = new Map<string, unknown>();

export function loadFromStorage<T>(key: string, fallback: T): T {
  if (unsaved.has(key)) return unsaved.get(key) as T;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
    queueMicrotask(() => window.dispatchEvent(new Event(STORAGE_ERROR)));
  }
}
