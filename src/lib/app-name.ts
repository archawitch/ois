export const DEFAULT_APP_NAME = "youcannameyourapphere";
export const APP_NAME_MAX_LENGTH = 25;

export type AppNameValidation =
  | { ok: true; value: string }
  | { ok: false; error: string };

const ENGLISH_ONLY_REGEX = /^[A-Za-z]+$/;

export function validateAppName(raw: string): AppNameValidation {
  if (raw.length === 0) {
    return { ok: false, error: "กรุณากรอกชื่อแอป" };
  }
  if (!ENGLISH_ONLY_REGEX.test(raw)) {
    return { ok: false, error: "ใช้ได้เฉพาะ A–Z และ a–z (ไม่มีเว้นวรรค)" };
  }
  if (raw.length > APP_NAME_MAX_LENGTH) {
    return { ok: false, error: `ความยาวไม่เกิน ${APP_NAME_MAX_LENGTH} ตัวอักษร` };
  }
  return { ok: true, value: raw };
}

export function normalizeStoredAppName(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_APP_NAME;
  const result = validateAppName(raw);
  if (!result.ok || result.value === "ohisasjetmam") return DEFAULT_APP_NAME;
  return result.value;
}
