const THAI_DIGITS = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const THAI_POSITIONS = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

function readSixDigitsThai(numStr: string, hasHigherGroup = false): string {
  let out = "";
  const len = numStr.length;
  for (let i = 0; i < len; i++) {
    const digit = Number(numStr[i]);
    const pos = len - i - 1;
    if (digit === 0) continue;

    const hasPrecedingNonZero =
      hasHigherGroup || (len > 1 && numStr.slice(0, -1).replace(/0/g, "").length > 0);
    if (pos === 0 && digit === 1 && hasPrecedingNonZero) {
      out += "เอ็ด";
    } else if (pos === 1 && digit === 2) {
      out += "ยี่" + THAI_POSITIONS[pos];
    } else if (pos === 1 && digit === 1) {
      out += THAI_POSITIONS[pos];
    } else {
      out += THAI_DIGITS[digit] + THAI_POSITIONS[pos];
    }
  }
  return out;
}

function readIntegerThai(intStr: string): string {
  const cleaned = intStr.replace(/^0+/, "");
  if (!cleaned) return "ศูนย์";
  if (cleaned.length <= 6) {
    return readSixDigitsThai(cleaned, false);
  }
  const head = cleaned.slice(0, -6);
  const tail = cleaned.slice(-6);
  const headText = readIntegerThai(head) + "ล้าน";
  const tailNum = Number(tail);
  if (tailNum === 0) return headText;
  return headText + readSixDigitsThai(tail, true);
}

export function numberToThaiBaht(amount: number): string {
  if (!Number.isFinite(amount)) return "";
  const isNegative = amount < 0;
  const roundedCents = Math.round(Math.abs(amount) * 100);
  const baht = Math.floor(roundedCents / 100);
  const satang = roundedCents % 100;

  if (baht === 0 && satang === 0) {
    return "ศูนย์บาทถ้วน";
  }

  let result = isNegative ? "ลบ" : "";
  if (baht > 0) {
    result += readIntegerThai(String(baht)) + "บาท";
  }
  if (satang === 0) {
    result += "ถ้วน";
  } else {
    result += readSixDigitsThai(String(satang)) + "สตางค์";
  }
  return result;
}

const EN_ONES = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const EN_SCALES = ["", "thousand", "million", "billion", "trillion"];

function readUnderThousandEn(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${EN_ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    const ten = EN_TENS[Math.floor(n / 10)];
    const one = EN_ONES[n % 10];
    parts.push(one ? `${ten}-${one}` : ten);
  } else if (n > 0) {
    parts.push(EN_ONES[n]);
  }
  return parts.join(" ");
}

function readIntegerEn(n: number): string {
  if (n === 0) return "zero";
  const parts: string[] = [];
  let scaleIdx = 0;
  let remaining = n;
  while (remaining > 0) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const label = EN_SCALES[scaleIdx];
      parts.unshift(label ? `${readUnderThousandEn(chunk)} ${label}` : readUnderThousandEn(chunk));
    }
    remaining = Math.floor(remaining / 1000);
    scaleIdx++;
  }
  return parts.join(" ");
}

export function numberToEnglishBaht(amount: number): string {
  if (!Number.isFinite(amount)) return "";
  const isNegative = amount < 0;
  const roundedCents = Math.round(Math.abs(amount) * 100);
  const baht = Math.floor(roundedCents / 100);
  const satang = roundedCents % 100;

  let text = "";
  if (baht === 0 && satang === 0) {
    text = "Zero Baht only";
  } else {
    const parts: string[] = [];
    if (baht > 0) {
      parts.push(`${readIntegerEn(baht)} Baht`);
    }
    if (satang > 0) {
      parts.push(`${readIntegerEn(satang)} Satang`);
    }
    text = parts.join(" and ") + (satang === 0 ? " only" : "");
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }

  return isNegative ? `Minus ${text.charAt(0).toLowerCase() + text.slice(1)}` : text;
}

export function formatBaht(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "0.00";
  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}
