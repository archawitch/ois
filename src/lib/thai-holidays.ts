export interface HolidayEntry {
  date: string; // YYYY-MM-DD
  name: string;
  isSubstitute?: boolean;
}

export const THAI_PUBLIC_HOLIDAYS: HolidayEntry[] = [
  // 2026 (B.E. 2569)
  { date: "2026-01-01", name: "วันขึ้นปีใหม่" },
  { date: "2026-01-02", name: "วันหยุดพิเศษปีใหม่" },
  { date: "2026-03-03", name: "วันมาฆบูชา" },
  { date: "2026-04-06", name: "วันจักรี" },
  { date: "2026-04-13", name: "วันสงกรานต์" },
  { date: "2026-04-14", name: "วันสงกรานต์" },
  { date: "2026-04-15", name: "วันสงกรานต์" },
  { date: "2026-05-01", name: "วันแรงงานแห่งชาติ" },
  { date: "2026-05-04", name: "วันฉัตรมงคล" },
  { date: "2026-06-01", name: "ชดเชยวันวิสาขบูชา", isSubstitute: true },
  { date: "2026-06-03", name: "วันเฉลิมฯ พระราชินี" },
  { date: "2026-07-28", name: "วันเฉลิมฯ รัชกาลที่ 10" },
  { date: "2026-07-29", name: "วันอาสาฬหบูชา" },
  { date: "2026-08-12", name: "วันแม่แห่งชาติ" },
  { date: "2026-10-13", name: "วันนวมินทรมหาราช" },
  { date: "2026-10-23", name: "วันปิยมหาราช" },
  { date: "2026-12-07", name: "ชดเชยวันพ่อแห่งชาติ", isSubstitute: true },
  { date: "2026-12-10", name: "วันรัฐธรรมนูญ" },
  { date: "2026-12-31", name: "วันสิ้นปี" },

  // 2027 (B.E. 2570)
  { date: "2027-01-01", name: "วันขึ้นปีใหม่" },
  { date: "2027-02-22", name: "ชดเชยวันมาฆบูชา", isSubstitute: true },
  { date: "2027-04-06", name: "วันจักรี" },
  { date: "2027-04-13", name: "วันสงกรานต์" },
  { date: "2027-04-14", name: "วันสงกรานต์" },
  { date: "2027-04-15", name: "วันสงกรานต์" },
  { date: "2027-05-03", name: "ชดเชยวันแรงงานแห่งชาติ", isSubstitute: true },
  { date: "2027-05-04", name: "วันฉัตรมงคล" },
  { date: "2027-05-20", name: "วันวิสาขบูชา" },
  { date: "2027-06-03", name: "วันเฉลิมฯ พระราชินี" },
  { date: "2027-07-19", name: "ชดเชยวันอาสาฬหบูชา", isSubstitute: true },
  { date: "2027-07-28", name: "วันเฉลิมฯ รัชกาลที่ 10" },
  { date: "2027-08-12", name: "วันแม่แห่งชาติ" },
  { date: "2027-10-13", name: "วันนวมินทรมหาราช" },
  { date: "2027-10-25", name: "ชดเชยวันปิยมหาราช", isSubstitute: true },
  { date: "2027-12-06", name: "ชดเชยวันพ่อแห่งชาติ", isSubstitute: true },
  { date: "2027-12-10", name: "วันรัฐธรรมนูญ" },
  { date: "2027-12-31", name: "วันสิ้นปี" },
];

export function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toISODateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function buildHolidayMap(customHolidays: HolidayEntry[] = []): Map<string, HolidayEntry> {
  const map = new Map<string, HolidayEntry>();
  for (const h of THAI_PUBLIC_HOLIDAYS) {
    map.set(h.date, h);
  }
  for (const h of customHolidays) {
    if (h.date) map.set(h.date, h);
  }
  return map;
}

export interface WorkdayCountResult {
  calendarDays: number;
  workdays: number;
  weekendDays: number;
  holidayDays: number;
  holidaysInRange: HolidayEntry[];
}

export function countWorkdays(
  startISO: string,
  endISO: string,
  customHolidays: HolidayEntry[] = []
): WorkdayCountResult {
  const start = parseISODateLocal(startISO);
  const end = parseISODateLocal(endISO);
  if (end < start) {
    return { calendarDays: 0, workdays: 0, weekendDays: 0, holidayDays: 0, holidaysInRange: [] };
  }

  const holidayMap = buildHolidayMap(customHolidays);
  let calendarDays = 0;
  let workdays = 0;
  let weekendDays = 0;
  let holidayDays = 0;
  const holidaysInRange: HolidayEntry[] = [];

  const cur = new Date(start);
  while (cur <= end) {
    calendarDays++;
    const dow = cur.getDay();
    const iso = toISODateLocal(cur);
    const holiday = holidayMap.get(iso);

    if (dow === 0 || dow === 6) {
      weekendDays++;
    } else if (holiday) {
      holidayDays++;
      holidaysInRange.push(holiday);
    } else {
      workdays++;
    }
    cur.setDate(cur.getDate() + 1);
  }

  return { calendarDays, workdays, weekendDays, holidayDays, holidaysInRange };
}

export function addWorkdays(
  startISO: string,
  numWorkdays: number,
  customHolidays: HolidayEntry[] = []
): string {
  const holidayMap = buildHolidayMap(customHolidays);
  const cur = parseISODateLocal(startISO);
  let added = 0;
  const step = numWorkdays >= 0 ? 1 : -1;
  const target = Math.abs(Math.floor(numWorkdays));

  if (target === 0) return startISO;

  while (added < target) {
    cur.setDate(cur.getDate() + step);
    const dow = cur.getDay();
    const iso = toISODateLocal(cur);
    if (dow !== 0 && dow !== 6 && !holidayMap.has(iso)) {
      added++;
    }
  }
  return toISODateLocal(cur);
}

export interface LongWeekendBlock {
  start: string;
  end: string;
  totalDaysOff: number;
  leaveDaysNeeded: string[];
  holidayNames: string[];
  type: "natural" | "bridge";
}

export function findLongWeekends(year: number, customHolidays: HolidayEntry[] = []): LongWeekendBlock[] {
  const holidayMap = buildHolidayMap(customHolidays);
  const isOff = (iso: string) => {
    const d = parseISODateLocal(iso);
    return d.getDay() === 0 || d.getDay() === 6 || holidayMap.has(iso);
  };

  // Build day list for the year
  const days: Array<{ iso: string; off: boolean; holidayName?: string }> = [];
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  const cur = new Date(start);
  while (cur <= end) {
    const iso = toISODateLocal(cur);
    const h = holidayMap.get(iso);
    days.push({ iso, off: isOff(iso), holidayName: h?.name });
    cur.setDate(cur.getDate() + 1);
  }

  const results: LongWeekendBlock[] = [];
  const seen = new Set<string>();

  // 1) Natural 3+ consecutive off days that contain at least 1 holiday
  let i = 0;
  while (i < days.length) {
    if (!days[i].off) {
      i++;
      continue;
    }
    let j = i;
    const hNames: string[] = [];
    while (j < days.length && days[j].off) {
      if (days[j].holidayName) hNames.push(days[j].holidayName!);
      j++;
    }
    const len = j - i;
    if (len >= 3 && hNames.length > 0) {
      const key = `${days[i].iso}_${days[j - 1].iso}`;
      seen.add(key);
      results.push({
        start: days[i].iso,
        end: days[j - 1].iso,
        totalDaysOff: len,
        leaveDaysNeeded: [],
        holidayNames: hNames,
        type: "natural",
      });
    }
    i = j;
  }

  // 2) Bridge opportunities: take 1 or 2 workdays off adjacent to holidays to get >= 4 days off
  for (let idx = 0; idx < days.length; idx++) {
    if (days[idx].off) continue;
    // Try bridging 1 day
    const prevOff = idx > 0 && days[idx - 1].off;
    const nextOff = idx + 1 < days.length && days[idx + 1].off;
    if (prevOff && nextOff) {
      let s = idx - 1;
      while (s > 0 && days[s - 1].off) s--;
      let e = idx + 1;
      while (e + 1 < days.length && days[e + 1].off) e++;
      const total = e - s + 1;
      const hNames = days
        .slice(s, e + 1)
        .map((d) => d.holidayName)
        .filter((x): x is string => Boolean(x));
      if (total >= 4 && hNames.length > 0) {
        const key = `${days[s].iso}_${days[e].iso}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            start: days[s].iso,
            end: days[e].iso,
            totalDaysOff: total,
            leaveDaysNeeded: [days[idx].iso],
            holidayNames: hNames,
            type: "bridge",
          });
        }
      }
    }
  }

  return results.sort((a, b) => a.start.localeCompare(b.start));
}

const TH_DAYS_FULL = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const TH_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];
const TH_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

export function formatThaiDate(dateOrIso: Date | string, style: "full" | "short" | "medium" | "iso" = "medium"): string {
  const d = typeof dateOrIso === "string" ? parseISODateLocal(dateOrIso) : dateOrIso;
  if (Number.isNaN(d.getTime())) return "";
  if (style === "iso") return toISODateLocal(d);
  const day = d.getDate();
  const monthIdx = d.getMonth();
  const beYear = d.getFullYear() + 543;
  if (style === "short") {
    return `${day} ${TH_MONTHS_SHORT[monthIdx]} ${beYear}`;
  }
  if (style === "medium") {
    return `${day} ${TH_MONTHS_FULL[monthIdx]} ${beYear}`;
  }
  return `วัน${TH_DAYS_FULL[d.getDay()]}ที่ ${day} ${TH_MONTHS_FULL[monthIdx]} ${beYear}`;
}
