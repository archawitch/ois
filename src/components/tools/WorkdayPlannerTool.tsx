"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { useQueryParam } from "@/lib/use-query-param";
import {
  addWorkdays,
  countWorkdays,
  findLongWeekends,
  formatThaiDate,
  parseISODateLocal,
  toISODateLocal,
  type HolidayEntry,
} from "@/lib/thai-holidays";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, inputClass, numberInputClass, buttonSecondaryClass } from "../ui/Field";

const WD_TABS = ["count", "holidays", "convert"] as const;

export function WorkdayPlannerTool() {
  const [tab, setTab] = useQueryParam<"count" | "holidays" | "convert">("tab", "count", WD_TABS);
  const [startISO, setStartISO] = useState("2027-01-01");
  const [endISO, setEndISO] = useState("2027-01-31");
  const [baseDate, setBaseDate] = useState("2027-01-01");
  const [addDaysNum, setAddDaysNum] = useState("30");
  const [addMode, setAddMode] = useState<"workday" | "calendar">("workday");

  const [holidayYear, setHolidayYear] = useState("2027");
  const [customHolidays, setCustomHolidays] = useLocalStorage<HolidayEntry[]>("custom-holidays", []);
  const [newHolDate, setNewHolDate] = useState("");
  const [newHolName, setNewHolName] = useState("");

  const [convDate, setConvDate] = useState("2027-01-01");

  useEffect(() => {
    const today = new Date();
    const iso = toISODateLocal(today);
    setStartISO(iso);
    setBaseDate(iso);
    setConvDate(iso);
    const end = new Date(today);
    end.setDate(end.getDate() + 30);
    setEndISO(toISODateLocal(end));
    const yr = today.getFullYear();
    setHolidayYear(yr === 2026 || yr === 2027 ? String(yr) : "2027");
  }, []);

  const countResult = useMemo(
    () => countWorkdays(startISO, endISO, customHolidays),
    [startISO, endISO, customHolidays]
  );

  const dueDateISO = useMemo(() => {
    const n = Number(addDaysNum) || 0;
    if (addMode === "workday") {
      return addWorkdays(baseDate, n, customHolidays);
    }
    const d = parseISODateLocal(baseDate);
    d.setDate(d.getDate() + Math.floor(n));
    return toISODateLocal(d);
  }, [baseDate, addDaysNum, addMode, customHolidays]);

  const longWeekends = useMemo(
    () => findLongWeekends(Number(holidayYear) || 2027, customHolidays),
    [holidayYear, customHolidays]
  );

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolDate || !newHolName.trim()) return;
    setCustomHolidays((prev) => [
      ...prev.filter((h) => h.date !== newHolDate),
      { date: newHolDate, name: newHolName.trim() },
    ]);
    setNewHolDate("");
    setNewHolName("");
  };

  const convFormats = useMemo(() => {
    const d = parseISODateLocal(convDate);
    if (Number.isNaN(d.getTime())) return [];
    const beYear = d.getFullYear() + 543;
    const ceYear = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return [
      { label: "ทางการไทย", value: formatThaiDate(d, "full") },
      { label: "กลาง (พ.ศ.)", value: formatThaiDate(d, "medium") },
      { label: "ย่อ (พ.ศ.)", value: formatThaiDate(d, "short") },
      { label: "วัน/เดือน/ปี (พ.ศ.)", value: `${dd}/${mm}/${beYear}` },
      { label: "วัน/เดือน/ปี (ค.ศ.)", value: `${dd}/${mm}/${ceYear}` },
      { label: "ISO 8601", value: `${ceYear}-${mm}-${dd}` },
    ];
  }, [convDate]);

  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "count", label: "นับวันทำงาน / หาวันครบกำหนด" },
          { value: "holidays", label: "วางแผนลาหยุดยาว (2569–2570)" },
          { value: "convert", label: "แปลง พ.ศ. ↔ ค.ศ." },
        ]}
      />

      {tab === "count" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className={`flex flex-col gap-4`}>
            <h2 className="text-xs font-semibold text-ink">นับวันทำงานระหว่างสองวัน</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="วันเริ่มต้น" htmlFor="wd-s">
                <input
                  id="wd-s"
                  type="date"
                  value={startISO}
                  onChange={(e) => setStartISO(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="วันสิ้นสุด" htmlFor="wd-e">
                <input
                  id="wd-e"
                  type="date"
                  value={endISO}
                  onChange={(e) => setEndISO(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border">
              <div className="rounded-md bg-well p-2.5">
                <div className="text-xs text-ink-muted">วันทำงาน</div>
                <div className="font-mono text-xl font-semibold text-ink tabular-nums">
                  {countResult.workdays}
                </div>
              </div>
              <div className="rounded-md bg-well p-2.5">
                <div className="text-xs text-ink-muted">รวมปฏิทิน</div>
                <div className="font-mono text-xl font-semibold text-ink tabular-nums">
                  {countResult.calendarDays}
                </div>
              </div>
              <div className="rounded-md bg-well p-2.5">
                <div className="text-xs text-ink-muted">เสาร์-อาทิตย์</div>
                <div className="font-mono text-xl font-semibold text-ink-secondary tabular-nums">
                  {countResult.weekendDays}
                </div>
              </div>
              <div className="rounded-md bg-well p-2.5">
                <div className="text-xs text-ink-muted">นักขัตฤกษ์</div>
                <div className="font-mono text-xl font-semibold text-ink-secondary tabular-nums">
                  {countResult.holidayDays}
                </div>
              </div>
            </div>

            {countResult.holidaysInRange.length > 0 && (
              <div className="text-xs text-ink-secondary flex flex-col gap-1">
                <span className="font-medium text-ink">วันหยุดในช่วงนี้:</span>
                {countResult.holidaysInRange.map((h) => (
                  <span key={h.date} className="font-mono text-xs">
                    • {formatThaiDate(h.date, "short")} — {h.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={`flex flex-col gap-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-ink">หาวันครบกำหนด</h2>
              <SegmentedControl
                value={addMode}
                onChange={setAddMode}
                options={[
                  { value: "workday", label: "วันทำการ" },
                  { value: "calendar", label: "วันปฏิทิน" },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="นับจากวันที่" htmlFor="wd-base">
                <input
                  id="wd-base"
                  type="date"
                  value={baseDate}
                  onChange={(e) => setBaseDate(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="บวกจำนวน (วัน)" htmlFor="wd-n">
                <input
                  id="wd-n"
                  type="number"
                  value={addDaysNum}
                  onChange={(e) => setAddDaysNum(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddMode("calendar");
                  setAddDaysNum("119");
                }}
                className={buttonSecondaryClass}
              >
                ทดลองงาน 119 วัน (ปฏิทิน)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMode("calendar");
                  setAddDaysNum("30");
                }}
                className={buttonSecondaryClass}
              >
                แจ้งลาออก 30 วัน
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMode("workday");
                  setAddDaysNum("15");
                }}
                className={buttonSecondaryClass}
              >
                15 วันทำการ
              </button>
            </div>

            <div className="rounded-lg border border-border bg-well p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-ink-muted">วันครบกำหนด</div>
                <div className="text-sm font-semibold text-ink mt-0.5">
                  {formatThaiDate(dueDateISO, "full")}
                </div>
                <div className="text-xs font-mono text-ink-secondary">{dueDateISO}</div>
              </div>
              <CopyButton text={formatThaiDate(dueDateISO, "full")} label="คัดลอก" />
            </div>
          </div>
        </div>
      )}

      {tab === "holidays" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`lg:col-span-8 flex flex-col gap-3`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-ink">วันหยุดยาว & แนะนำวันลาเชื่อม</h2>
              <SegmentedControl
                value={holidayYear}
                onChange={setHolidayYear}
                options={[
                  { value: "2026", label: "2569 (2026)" },
                  { value: "2027", label: "2570 (2027)" },
                ]}
              />
            </div>

            <div className="flex flex-col divide-y divide-border border-t border-b border-border">
              {longWeekends.map((blk) => (
                <div
                  key={`${blk.start}-${blk.end}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-ink">
                        {formatThaiDate(blk.start, "short")} – {formatThaiDate(blk.end, "short")}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          blk.type === "natural"
                            ? "text-ink-muted"
                            : "text-warning"
                        }`}
                      >
                        {blk.type === "natural"
                          ? `หยุดยาว ${blk.totalDaysOff} วัน (ไม่ต้องลา)`
                          : `ลา ${blk.leaveDaysNeeded.length} วัน → หยุด ${blk.totalDaysOff} วัน`}
                      </span>
                    </div>
                    <div className="text-xs text-ink-secondary mt-0.5">
                      {blk.holidayNames.join(", ")}
                      {blk.leaveDaysNeeded.length > 0 && (
                        <span className="text-warning font-medium">
                          {" "}
                          (แนะนำลาวันที่ {blk.leaveDaysNeeded.map((d) => formatThaiDate(d, "short")).join(", ")})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={`lg:col-span-4 flex flex-col gap-3`}>
            <h2 className="text-xs font-semibold text-ink">เพิ่มวันหยุดบริษัทส่วนตัว</h2>
            <form onSubmit={handleAddHoliday} className="flex flex-col gap-3">
              <input
                type="date"
                value={newHolDate}
                onChange={(e) => setNewHolDate(e.target.value)}
                className={inputClass}
              />
              <input
                type="text"
                value={newHolName}
                onChange={(e) => setNewHolName(e.target.value)}
                placeholder="เช่น วันหยุดประจำปีบริษัท"
                className={inputClass}
              />
              <button type="submit" className={buttonSecondaryClass}>
                <Plus className="w-3.5 h-3.5" /> เพิ่มวันหยุด
              </button>
            </form>

            {customHolidays.length > 0 && (
              <div className="pt-2 border-t border-border flex flex-col gap-2">
                {customHolidays.map((h) => (
                  <div key={h.date} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate">
                      <span className="font-mono text-ink-muted mr-1.5">{h.date}</span>
                      {h.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomHolidays((prev) => prev.filter((x) => x.date !== h.date))}
                      aria-label="ลบวันหยุด"
                      className="text-ink-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "convert" && (
        <div className={`flex flex-col gap-4`}>
          <Field label="เลือกวันที่" htmlFor="conv-date">
            <input
              id="conv-date"
              type="date"
              value={convDate}
              onChange={(e) => setConvDate(e.target.value)}
              className={inputClass}
            />
          </Field>

          <div className="flex flex-col gap-2">
            {convFormats.map((f) => (
              <div
                key={f.label}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-canvas px-3 py-2"
              >
                <div>
                  <div className="text-xs text-ink-muted">{f.label}</div>
                  <div className="text-sm font-medium text-ink font-mono">{f.value}</div>
                </div>
                <CopyButton text={f.value} label="คัดลอก" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
