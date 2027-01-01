"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { toISODateLocal } from "@/lib/thai-holidays";
import { CopyButton } from "../ui/CopyButton";
import { Field, inputClass } from "../ui/Field";

interface CityZone {
  id: string;
  label: string;
  tz: string;
}

const CITY_PRESETS: CityZone[] = [
  { id: "bkk", label: "กรุงเทพฯ (BKK)", tz: "Asia/Bangkok" },
  { id: "sgp", label: "สิงคโปร์ (SGT)", tz: "Asia/Singapore" },
  { id: "tyo", label: "โตเกียว (JST)", tz: "Asia/Tokyo" },
  { id: "sel", label: "โซล (KST)", tz: "Asia/Seoul" },
  { id: "del", label: "อินเดีย (IST)", tz: "Asia/Kolkata" },
  { id: "dxb", label: "ดูไบ (GST)", tz: "Asia/Dubai" },
  { id: "ber", label: "เบอร์ลิน (CET)", tz: "Europe/Berlin" },
  { id: "lon", label: "ลอนดอน (GMT/BST)", tz: "Europe/London" },
  { id: "nyc", label: "นิวยอร์ก (ET)", tz: "America/New_York" },
  { id: "sfo", label: "ซานฟรานฯ (PT)", tz: "America/Los_Angeles" },
  { id: "syd", label: "ซิดนีย์ (AET)", tz: "Australia/Sydney" },
];

function formatInZone(date: Date, tz: string) {
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const dateFmt = new Intl.DateTimeFormat("th-TH", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    hour12: false,
  }).format(date);
  return {
    time: timeFmt.format(date),
    dateLabel: dateFmt.format(date),
    hour: Number(hourStr) % 24,
  };
}

export function TimezonePlannerTool() {
  const [selectedIds, setSelectedIds] = useLocalStorage<string[]>("tz-cities", ["bkk", "sgp", "tyo", "lon", "nyc"]);
  const [dateISO, setDateISO] = useState("2027-01-01");
  const [slotIndex, setSlotIndex] = useState(28); // 14:00 BKK (28 * 30min)

  useEffect(() => {
    setDateISO(toISODateLocal(new Date()));
  }, []);

  const bkkHour = Math.floor(slotIndex / 2);
  const bkkMin = (slotIndex % 2) * 30;
  const baseUtc = useMemo(() => {
    const [y, m, d] = dateISO.split("-").map(Number);
    // Asia/Bangkok is always UTC+7 (no DST)
    return new Date(Date.UTC(y || 2027, (m || 1) - 1, d || 1, bkkHour - 7, bkkMin));
  }, [dateISO, bkkHour, bkkMin]);

  const activeCities = selectedIds
    .map((id) => CITY_PRESETS.find((c) => c.id === id))
    .filter((c): c is CityZone => Boolean(c));

  const availableCities = CITY_PRESETS.filter((c) => !selectedIds.includes(c.id));

  const hoursArray = Array.from({ length: 24 }, (_, i) => i);

  const inviteText = useMemo(() => {
    const lines = [
      `เวลานัดประชุม (${dateISO}):`,
      ...activeCities.map((c) => {
        const info = formatInZone(baseUtc, c.tz);
        return `• ${c.label}: ${info.time} (${info.dateLabel})`;
      }),
    ];
    return lines.join("\n");
  }, [activeCities, baseUtc, dateISO]);

  return (
    <div className="flex flex-col gap-6">
      <div className={`flex flex-col gap-4`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <Field label="วันที่อ้างอิง" htmlFor="tz-date">
            <input
              id="tz-date"
              type="date"
              value={dateISO}
              onChange={(e) => setDateISO(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="sm:col-span-2 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-secondary">เลื่อนเวลาประเทศไทย (BKK)</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {String(bkkHour).padStart(2, "0")}:{String(bkkMin).padStart(2, "0")} น.
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={47}
              value={slotIndex}
              onChange={(e) => setSlotIndex(Number(e.target.value))}
              className="w-full accent-ink cursor-pointer"
              aria-label="เวลาประเทศไทย"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <div className="flex flex-wrap gap-2">
            {availableCities.slice(0, 6).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedIds((prev) => [...prev, c.id])}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-xs text-ink-secondary hover:bg-well hover:text-ink cursor-pointer"
              >
                <Plus className="w-3 h-3" /> {c.label}
              </button>
            ))}
          </div>
          <CopyButton text={inviteText} label="คัดลอกเวลานัดประชุม" variant="primary" />
        </div>
      </div>

      <div className={`flex flex-col gap-3 overflow-x-auto`}>
        <div className="min-w-[640px] flex flex-col gap-3">
          {activeCities.map((city) => {
            const info = formatInZone(baseUtc, city.tz);
            return (
              <div key={city.id} className="grid grid-cols-12 items-center gap-3 py-1.5 border-b border-border/50 last:border-none">
                <div className="col-span-3 flex items-center justify-between gap-2 pr-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-ink truncate">{city.label}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-sm font-semibold tabular-nums">{info.time}</span>
                      <span className="text-xs text-ink-muted">{info.dateLabel}</span>
                    </div>
                  </div>
                  {city.id !== "bkk" && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds((prev) => prev.filter((id) => id !== city.id))}
                      aria-label={`นำ ${city.label} ออก`}
                      className="rounded-md p-1 text-ink-muted hover:text-danger cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="col-span-9 grid grid-cols-24 gap-0.5">
                  {hoursArray.map((bkkH) => {
                    const [y, m, d] = dateISO.split("-").map(Number);
                    const cellDate = new Date(Date.UTC(y || 2027, (m || 1) - 1, d || 1, bkkH - 7, 0));
                    const localH = formatInZone(cellDate, city.tz).hour;
                    const isSelected = bkkH === bkkHour;
                    const isWork = localH >= 9 && localH < 18;
                    const isSoft = localH >= 7 && localH < 21;
                    return (
                      <button
                        key={bkkH}
                        type="button"
                        onClick={() => setSlotIndex(bkkH * 2)}
                        title={`${city.label}: ${String(localH).padStart(2, "0")}:00`}
                        className={`h-8 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-cta-bg text-cta-fg font-semibold"
                            : isWork
                            ? "bg-positive-soft text-positive border border-positive/20"
                            : isSoft
                            ? "bg-well text-ink-secondary"
                            : "bg-canvas text-ink-muted"
                        }`}
                      >
                        {localH}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-ink-muted">
          สีเขียวคือเวลาทำการ 09:00–17:59 น. คลิกช่องชั่วโมงเพื่อเปลี่ยนเวลานัด
        </p>
      </div>
    </div>
  );
}
