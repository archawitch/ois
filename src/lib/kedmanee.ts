// Bi-directional Thai Kedmanee <-> US QWERTY keyboard layout mapping
const EN_CHARS =
  "`1234567890-=qwertyuiop[]\\asdfghjkl;'zxcvbnm,./~!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:\"ZXCVBNM<>?";
const TH_CHARS =
  "_ๅ/-ภถุึคตจขชๆไำพะัีรนยบลฃฟหกดเ้่าสวงผปแอิืทมใฝ%+๑๒๓๔ู฿๕๖๗๘๙๐\"ฎฑธํ๊ณฯญฐ,ฅฤฆฏโฌ็๋ษศซ.()ฉฮฺ์?ฒฬฦ";

const EN_TO_TH = new Map<string, string>();
const TH_TO_EN = new Map<string, string>();

for (let i = 0; i < Math.min(EN_CHARS.length, TH_CHARS.length); i++) {
  const en = EN_CHARS[i];
  const th = TH_CHARS[i];
  EN_TO_TH.set(en, th);
  if (!TH_TO_EN.has(th)) {
    TH_TO_EN.set(th, en);
  }
}

export function convertEnToTh(text: string): string {
  let out = "";
  for (const ch of text) {
    out += EN_TO_TH.get(ch) ?? ch;
  }
  return out;
}

export function convertThToEn(text: string): string {
  let out = "";
  for (const ch of text) {
    out += TH_TO_EN.get(ch) ?? ch;
  }
  return out;
}

export function autoSwapKeyboardLayout(text: string): { result: string; direction: "en-to-th" | "th-to-en" } {
  let thaiCount = 0;
  let latinCount = 0;
  for (const ch of text) {
    if (ch >= "\u0E00" && ch <= "\u0E7F") thaiCount++;
    else if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) latinCount++;
  }
  if (thaiCount > latinCount) {
    return { result: convertThToEn(text), direction: "th-to-en" };
  }
  return { result: convertEnToTh(text), direction: "en-to-th" };
}
