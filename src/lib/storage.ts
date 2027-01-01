export const STORAGE_PREFIX = "ois:v1:";

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}

export function removeStorage(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_PREFIX + key);
  } catch {
    // Ignore
  }
}

export function exportAllOisData(): string {
  const data: Record<string, unknown> = {};
  if (typeof window !== "undefined") {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        const raw = window.localStorage.getItem(k);
        if (raw !== null) {
          try {
            data[k] = JSON.parse(raw);
          } catch {
            data[k] = raw;
          }
        }
      }
    }
    const theme = window.localStorage.getItem("color-scheme");
    if (theme === "light" || theme === "dark") {
      data["color-scheme"] = theme;
    }
  }
  return JSON.stringify(
    {
      app: "ohisasjetmam",
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
    },
    null,
    2
  );
}

export function importAllOisData(jsonString: string): { count: number } {
  const parsed = JSON.parse(jsonString) as { app?: string; data?: Record<string, unknown> };
  if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.data !== "object") {
    throw new Error("รูปแบบไฟล์สำรองไม่ถูกต้อง");
  }
  let count = 0;
  for (const [k, v] of Object.entries(parsed.data)) {
    if (k.startsWith(STORAGE_PREFIX)) {
      window.localStorage.setItem(k, JSON.stringify(v));
      count++;
    } else if (k === "color-scheme" && (v === "light" || v === "dark")) {
      window.localStorage.setItem("color-scheme", v);
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.setAttribute("content", v);
      count++;
    }
  }
  return { count };
}

export function clearAllOisData(): void {
  if (typeof window === "undefined") return;
  const toRemove: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(STORAGE_PREFIX)) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    window.localStorage.removeItem(k);
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(content: string, filename: string, mime = "text/plain;charset=utf-8"): void {
  downloadBlob(new Blob([content], { type: mime }), filename);
}
