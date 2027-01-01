"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Download, Save } from "lucide-react";
import { useProfile } from "@/lib/profile";
import { useLocalStorage } from "@/lib/use-local-storage";
import { useQueryParam } from "@/lib/use-query-param";
import { downloadText } from "@/lib/storage";
import { formatBaht, formatNumber } from "@/lib/thai-baht";
import { toISODateLocal } from "@/lib/thai-holidays";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, wellClass, sectionClass, inputClass, numberInputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

interface OtEntry {
  id: string;
  date: string;
  label: string;
  rate: number;
  minutes: number;
  detail: string;
}

const RATE_PRESETS = [
  { value: "1.5", label: "1.5x ปกติ" },
  { value: "1", label: "1.0x วันหยุดในเวลา" },
  { value: "2", label: "2.0x" },
  { value: "3", label: "3.0x วันหยุดนอกเวลา" },
];

function diffMinutesOvernight(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) return 0;
  const s = sh * 60 + sm;
  let e = eh * 60 + em;
  if (e <= s) e += 24 * 60;
  return e - s;
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h} ชม.`;
  return `${h} ชม. ${m} นาที`;
}

export function OtCalculatorTool() {
  const { profile, hydrated, updateProfile } = useProfile();

  const [salary, setSalary] = useState(String(profile.baseSalary));
  const [workDays, setWorkDays] = useState(String(profile.workDaysPerMonth));
  const [workHours, setWorkHours] = useState(String(profile.workHoursPerDay));
  const [syncedProfile, setSyncedProfile] = useState(false);

  const [month, setMonth] = useState("2027-01");
  const [entryDate, setEntryDate] = useState("2027-01-01");
  const [inputMode, setInputMode] = useQueryParam<"range" | "duration">("mode", "range", ["range", "duration"] as const);
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("21:00");
  const [breakMin, setBreakMin] = useState("0");
  const [manualHours, setManualHours] = useState("2");
  const [manualMins, setManualMins] = useState("0");
  const [rateStr, setRateStr] = useState("1.5");
  const [label, setLabel] = useState("");
  const [savedFlag, setSavedFlag] = useState(false);

  const [logsByMonth, setLogsByMonth, logsHydrated] = useLocalStorage<Record<string, OtEntry[]>>("ot-logs", {});

  useEffect(() => {
    const today = new Date();
    const iso = toISODateLocal(today);
    setMonth(iso.slice(0, 7));
    setEntryDate(iso);
  }, []);

  useEffect(() => {
    if (hydrated && !syncedProfile) {
      setSalary(String(profile.baseSalary));
      setWorkDays(String(profile.workDaysPerMonth));
      setWorkHours(String(profile.workHoursPerDay));
      setSyncedProfile(true);
    }
  }, [hydrated, syncedProfile, profile.baseSalary, profile.workDaysPerMonth, profile.workHoursPerDay]);

  const baseSalaryNum = Math.max(0, Number(salary) || 0);
  const daysNum = Math.max(1, Number(workDays) || 30);
  const hoursNum = Math.max(1, Number(workHours) || 8);
  const dailyRate = baseSalaryNum / daysNum;
  const hourlyRate = dailyRate / hoursNum;

  const rateNum = Math.max(0, Number(rateStr) || 0);
  const currentMinutes = useMemo(() => {
    if (inputMode === "range") {
      const raw = diffMinutesOvernight(startTime, endTime);
      return Math.max(0, raw - Math.max(0, Number(breakMin) || 0));
    }
    return Math.max(0, (Number(manualHours) || 0) * 60 + (Number(manualMins) || 0));
  }, [inputMode, startTime, endTime, breakMin, manualHours, manualMins]);

  const currentPay = hourlyRate * rateNum * (currentMinutes / 60);
  const entries = useMemo(() => logsByMonth[month] ?? [], [logsByMonth, month]);

  const totalMinutes = entries.reduce((acc, e) => acc + e.minutes, 0);
  const totalOtPay = entries.reduce((acc, e) => acc + hourlyRate * e.rate * (e.minutes / 60), 0);

  const handleSaveToProfile = () => {
    updateProfile({
      baseSalary: baseSalaryNum,
      workDaysPerMonth: daysNum,
      workHoursPerDay: hoursNum,
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1500);
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentMinutes <= 0 || rateNum <= 0) return;
    const entryMonth = entryDate.slice(0, 7) || month;
    const detail =
      inputMode === "range"
        ? `${startTime}–${endTime}${Number(breakMin) > 0 ? ` (พัก ${breakMin} น.)` : ""}`
        : formatDuration(currentMinutes);

    const newEntry: OtEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: entryDate,
      label: label.trim() || "ทำงานล่วงเวลา",
      rate: rateNum,
      minutes: currentMinutes,
      detail,
    };

    setLogsByMonth((prev) => ({
      ...prev,
      [entryMonth]: [...(prev[entryMonth] ?? []), newEntry].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    if (entryMonth !== month) setMonth(entryMonth);
    setLabel("");
  };

  const removeEntry = (id: string) => {
    setLogsByMonth((prev) => ({
      ...prev,
      [month]: (prev[month] ?? []).filter((e) => e.id !== id),
    }));
  };

  const summaryText = useMemo(() => {
    const lines = [
      `สรุปโอทีประจำเดือน ${month}`,
      `ฐานเงินเดือน: ${formatNumber(baseSalaryNum)} บาท (${daysNum} วัน × ${hoursNum} ชม. = ${formatBaht(hourlyRate)} บาท/ชม.)`,
      "──────────────────",
      ...entries.map((e) => {
        const pay = hourlyRate * e.rate * (e.minutes / 60);
        return `• ${e.date} | ${e.label} (${e.rate}x, ${formatDuration(e.minutes)}) = ${formatBaht(pay)} บาท`;
      }),
      "──────────────────",
      `รวมเวลาโอที: ${formatDuration(totalMinutes)}`,
      `รวมค่าโอที: ${formatBaht(totalOtPay)} บาท`,
      `รวมเงินเดือน + โอที: ${formatBaht(baseSalaryNum + totalOtPay)} บาท`,
    ];
    return lines.join("\n");
  }, [month, baseSalaryNum, daysNum, hoursNum, hourlyRate, entries, totalMinutes, totalOtPay]);

  const handleExportCsv = () => {
    const header = "date,label,rate,minutes,hours,detail,amount_thb";
    const rows = entries.map((e) => {
      const pay = hourlyRate * e.rate * (e.minutes / 60);
      const safeLabel = `"${e.label.replaceAll('"', '""')}"`;
      const safeDetail = `"${e.detail.replaceAll('"', '""')}"`;
      return `${e.date},${safeLabel},${e.rate},${e.minutes},${(e.minutes / 60).toFixed(2)},${safeDetail},${pay.toFixed(2)}`;
    });
    downloadText("\uFEFF" + [header, ...rows].join("\n"), `ot-${month}.csv`, "text/csv;charset=utf-8");
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Base Salary Strip — Open paper */}
      <div className="pb-6 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-ink">ฐานคำนวณ</h2>
          <button type="button" onClick={handleSaveToProfile} className={buttonSecondaryClass}>
            <Save className="w-3.5 h-3.5" />
            {savedFlag ? "บันทึกแล้ว" : "บันทึกเข้าโปรไฟล์"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="เงินเดือนพื้นฐาน (บาท)" htmlFor="ot-salary">
            <input
              id="ot-salary"
              type="number"
              min={0}
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              className={numberInputClass}
            />
          </Field>
          <Field label="หารจำนวนวัน/เดือน" htmlFor="ot-days">
            <input
              id="ot-days"
              type="number"
              min={1}
              max={31}
              value={workDays}
              onChange={(e) => setWorkDays(e.target.value)}
              className={numberInputClass}
            />
          </Field>
          <Field label="ชั่วโมง/วัน" htmlFor="ot-hours">
            <input
              id="ot-hours"
              type="number"
              min={1}
              max={24}
              value={workHours}
              onChange={(e) => setWorkHours(e.target.value)}
              className={numberInputClass}
            />
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-border">
          <div>
            <div className="text-xs text-ink-muted">ฐาน/วัน</div>
            <div className="font-mono text-sm font-medium tabular-nums">{formatBaht(dailyRate)}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">ฐาน/ชม. (1.0x)</div>
            <div className="font-mono text-sm font-medium tabular-nums">{formatBaht(hourlyRate)}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">1.5x (วันทำงาน)</div>
            <div className="font-mono text-sm font-semibold text-ink tabular-nums">
              {formatBaht(hourlyRate * 1.5)}
            </div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">2.0x</div>
            <div className="font-mono text-sm font-medium tabular-nums">{formatBaht(hourlyRate * 2)}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">3.0x (วันหยุดนอกเวลา)</div>
            <div className="font-mono text-sm font-semibold text-ink tabular-nums">
              {formatBaht(hourlyRate * 3)}
            </div>
          </div>
        </div>
      </div>

      {/* Calculator + Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
        <form onSubmit={handleAddEntry} className="lg:col-span-3 flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">เพิ่มรายการโอที</h2>
            <SegmentedControl
              value={inputMode}
              onChange={setInputMode}
              options={[
                { value: "range", label: "เวลาเริ่ม–เลิก" },
                { value: "duration", label: "ชั่วโมง/นาที" },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="วันที่" htmlFor="ot-date">
              <input
                id="ot-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="รายละเอียด (ไม่บังคับ)" htmlFor="ot-label">
              <input
                id="ot-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="เช่น ปิดงบรายเดือน, แก้บั๊กด่วน"
                className={inputClass}
              />
            </Field>
          </div>

          {inputMode === "range" ? (
            <div className="grid grid-cols-3 gap-3">
              <Field label="เริ่ม" htmlFor="ot-start">
                <input
                  id="ot-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="เลิก (ข้ามคืนได้)" htmlFor="ot-end">
                <input
                  id="ot-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="หักเวลาพัก (นาที)" htmlFor="ot-break">
                <select
                  id="ot-break"
                  value={breakMin}
                  onChange={(e) => setBreakMin(e.target.value)}
                  className={inputClass}
                >
                  <option value="0">ไม่หัก</option>
                  <option value="30">30 นาที</option>
                  <option value="60">60 นาที</option>
                </select>
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="ชั่วโมง" htmlFor="ot-mh">
                <input
                  id="ot-mh"
                  type="number"
                  min={0}
                  value={manualHours}
                  onChange={(e) => setManualHours(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="นาที" htmlFor="ot-mm">
                <input
                  id="ot-mm"
                  type="number"
                  min={0}
                  max={59}
                  value={manualMins}
                  onChange={(e) => setManualMins(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-ink-secondary">อัตราคูณโอที</span>
            <div className="flex flex-wrap items-center gap-2">
              {RATE_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setRateStr(p.value)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    rateStr === p.value
                      ? "border-ink bg-well text-ink font-medium"
                      : "border-border bg-surface text-ink-secondary hover:bg-well"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <input
                type="number"
                step="0.25"
                min={0}
                value={rateStr}
                onChange={(e) => setRateStr(e.target.value)}
                aria-label="อัตราคูณกำหนดเอง"
                className={`${numberInputClass} w-20 py-1.5 text-xs`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
            <div>
              <div className="text-xs text-ink-secondary">
                {formatDuration(currentMinutes)} × {rateNum}x ({formatBaht(hourlyRate)} บาท/ชม.)
              </div>
              <div className="font-mono text-xl font-semibold text-ink tabular-nums mt-0.5">
                {formatBaht(currentPay)} <span className="text-xs font-normal text-ink-secondary">บาท</span>
              </div>
            </div>
            <button type="submit" disabled={currentMinutes <= 0} className={buttonPrimaryClass}>
              <Plus className="w-4 h-4" /> เพิ่มลงตาราง
            </button>
          </div>
        </form>

        {/* Monthly Summary Ledger */}
        <div className={`${wellClass} lg:col-span-2 flex flex-col gap-3`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-ink">สรุปประจำเดือน</h2>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="เลือกเดือน"
              className="rounded-md border border-border bg-surface px-2 py-1 text-xs font-mono text-ink"
            />
          </div>

          <div className="flex flex-col gap-3 py-2 border-y border-border">
            <div className="flex justify-between text-xs">
              <span className="text-ink-secondary">จำนวนรายการ</span>
              <span className="font-mono tabular-nums">{entries.length} วัน</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-ink-secondary">รวมเวลาโอที</span>
              <span className="font-mono font-medium tabular-nums">{formatDuration(totalMinutes)}</span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-xs text-ink-secondary">รวมค่าโอที</span>
              <span className="font-mono text-xl font-semibold text-ink tabular-nums">
                {formatBaht(totalOtPay)}
              </span>
            </div>
            <div className="flex justify-between text-xs pt-1 border-t border-border/60">
              <span className="text-ink-secondary">ฐานเงินเดือน + โอที</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatBaht(baseSalaryNum + totalOtPay)} บาท
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-auto">
            <CopyButton
              text={summaryText}
              label="คัดลอกสรุปส่ง HR/LINE"
              disabled={entries.length === 0}
              className="flex-1"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={entries.length === 0}
              className={buttonSecondaryClass}
            >
              <Download className="w-3.5 h-3.5" /> ส่งออก CSV
            </button>
          </div>
        </div>
      </div>

      {/* Log Table */}
      <div className={sectionClass}>
        <h2 className="text-sm font-semibold text-ink mb-3">รายการโอทีเดือน {month}</h2>
        {!logsHydrated ? null : entries.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">ยังไม่มีรายการในเดือนนี้</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-ink-muted text-left">
                  <th className="py-2 pr-3 font-medium">วันที่</th>
                  <th className="py-2 pr-3 font-medium">รายการ</th>
                  <th className="py-2 pr-3 font-medium">ช่วงเวลา</th>
                  <th className="py-2 pr-3 font-medium text-right">อัตรา</th>
                  <th className="py-2 pr-3 font-medium text-right">เวลา</th>
                  <th className="py-2 pr-3 font-medium text-right">ยอดเงิน (บาท)</th>
                  <th className="py-2 w-8"><span className="sr-only">จัดการ</span></th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const pay = hourlyRate * entry.rate * (entry.minutes / 60);
                  return (
                    <tr key={entry.id} className="border-b border-border/60 last:border-none">
                      <td className="py-2.5 pr-3 font-mono whitespace-nowrap tabular-nums">{entry.date}</td>
                      <td className="py-2.5 pr-3 text-ink">{entry.label}</td>
                      <td className="py-2.5 pr-3 text-ink-secondary font-mono whitespace-nowrap">{entry.detail}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{entry.rate}x</td>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap tabular-nums">
                        {formatDuration(entry.minutes)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-medium tabular-nums">
                        {formatBaht(pay)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeEntry(entry.id)}
                          aria-label="ลบรายการ"
                          className="rounded-md p-1 text-ink-muted hover:text-danger hover:bg-well cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
