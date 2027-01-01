"use client";

import { useEffect, useMemo, useState } from "react";
import { useProfile } from "@/lib/profile";
import { calculateThaiTax } from "@/lib/thai-tax";
import { formatBaht, formatNumber } from "@/lib/thai-baht";
import { CopyButton } from "../ui/CopyButton";
import { Field, sectionClass, numberInputClass, inputClass } from "../ui/Field";

interface Offer {
  name: string;
  salary: number;
  bonusMonths: number;
  monthlyAllowance: number;
  employerPvdPct: number;
  employeePvdPct: number;
  leaveDays: number;
  wfhDaysPerWeek: number;
  commuteCostPerDay: number;
  commuteMinPerDay: number;
}

function evaluateOffer(o: Offer, ssoCap: number) {
  const annualBonus = o.salary * o.bonusMonths;
  const annualAllowances = o.monthlyAllowance * 12;
  const annualEmployerPvd = o.salary * 12 * (o.employerPvdPct / 100);
  const annualEmployeePvd = o.salary * 12 * (o.employeePvdPct / 100);
  const ssoMonthly = Math.min(o.salary, ssoCap) * 0.05;

  const tax = calculateThaiTax({
    monthlySalary: o.salary,
    bonus: annualBonus + annualAllowances,
    ssoMonthly,
    ssoAnnualCap: ssoCap * 0.05 * 12,
    pvdAnnual: annualEmployeePvd,
  });

  const officeDaysPerWeek = Math.max(0, 5 - Math.min(5, o.wfhDaysPerWeek));
  const workWeeksPerYear = Math.max(1, 50 - o.leaveDays / 5);
  const officeDaysPerYear = officeDaysPerWeek * workWeeksPerYear;

  const annualCommuteCost = officeDaysPerYear * o.commuteCostPerDay;
  const annualCommuteHours = (officeDaysPerYear * o.commuteMinPerDay) / 60;
  const annualWorkHours = workWeeksPerYear * 40;
  const totalTimeHours = annualWorkHours + annualCommuteHours;

  const annualGrossCash = o.salary * 12 + annualBonus + annualAllowances;
  const annualTotalComp = annualGrossCash + annualEmployerPvd;
  const annualNetAfterTax = annualGrossCash - tax.annualTax - tax.annualSso;
  const annualNetAfterCommute = annualNetAfterTax - annualCommuteCost;
  const trueHourlyRate = totalTimeHours > 0 ? annualNetAfterCommute / totalTimeHours : 0;

  return {
    annualGrossCash,
    annualEmployerPvd,
    annualTotalComp,
    annualTax: tax.annualTax,
    annualNetAfterTax,
    annualCommuteCost,
    annualCommuteHours,
    annualNetAfterCommute,
    trueHourlyRate,
  };
}

export function OfferCompareTool() {
  const { profile, hydrated } = useProfile();
  const [initialized, setInitialized] = useState(false);

  const [offers, setOffers] = useState<[Offer, Offer]>([
    {
      name: "งานปัจจุบัน",
      salary: 35000,
      bonusMonths: 2,
      monthlyAllowance: 0,
      employerPvdPct: 5,
      employeePvdPct: 5,
      leaveDays: 10,
      wfhDaysPerWeek: 2,
      commuteCostPerDay: 120,
      commuteMinPerDay: 90,
    },
    {
      name: "ข้อเสนอใหม่",
      salary: 48000,
      bonusMonths: 1,
      monthlyAllowance: 1000,
      employerPvdPct: 5,
      employeePvdPct: 5,
      leaveDays: 12,
      wfhDaysPerWeek: 1,
      commuteCostPerDay: 160,
      commuteMinPerDay: 120,
    },
  ]);

  useEffect(() => {
    if (hydrated && !initialized) {
      setOffers((prev) => [
        { ...prev[0], salary: profile.baseSalary, employeePvdPct: profile.pvdRate },
        prev[1],
      ]);
      setInitialized(true);
    }
  }, [hydrated, initialized, profile]);

  const updateOffer = <K extends keyof Offer>(idx: 0 | 1, key: K, val: Offer[K]) => {
    setOffers((prev) => {
      const next: [Offer, Offer] = [{ ...prev[0] }, { ...prev[1] }];
      next[idx][key] = val;
      return next;
    });
  };

  const results = useMemo(
    () => [evaluateOffer(offers[0], profile.ssoWageCap), evaluateOffer(offers[1], profile.ssoWageCap)],
    [offers, profile.ssoWageCap]
  );

  const diffNet = results[1].annualNetAfterCommute - results[0].annualNetAfterCommute;
  const diffPct =
    results[0].annualNetAfterCommute > 0 ? (diffNet / results[0].annualNetAfterCommute) * 100 : 0;

  const copySummary = [
    `เปรียบเทียบข้อเสนองาน: ${offers[0].name} vs ${offers[1].name}`,
    `• รายได้สุทธิหลังภาษี & ค่าเดินทาง/ปี: ${formatNumber(results[0].annualNetAfterCommute, 0)} vs ${formatNumber(results[1].annualNetAfterCommute, 0)} บาท (${diffNet >= 0 ? "+" : ""}${formatNumber(diffNet, 0)} บาท, ${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(1)}%)`,
    `• ค่าแรงจริงต่อชั่วโมง (รวมเวลาเดินทาง): ${formatBaht(results[0].trueHourlyRate)} vs ${formatBaht(results[1].trueHourlyRate)} บาท/ชม.`,
    `• เวลาเดินทาง/ปี: ${formatNumber(results[0].annualCommuteHours, 0)} vs ${formatNumber(results[1].annualCommuteHours, 0)} ชม.`,
  ].join("\n");

  const metricRows = [
    {
      label: "รายได้เงินสดรวม/ปี (ก่อนภาษี)",
      a: `${formatNumber(results[0].annualGrossCash, 0)} บาท`,
      b: `${formatNumber(results[1].annualGrossCash, 0)} บาท`,
      delta: results[1].annualGrossCash - results[0].annualGrossCash,
      suffix: " บาท",
    },
    {
      label: "PVD นายจ้างสมทบ/ปี",
      a: `${formatNumber(results[0].annualEmployerPvd, 0)} บาท`,
      b: `${formatNumber(results[1].annualEmployerPvd, 0)} บาท`,
      delta: results[1].annualEmployerPvd - results[0].annualEmployerPvd,
      suffix: " บาท",
    },
    {
      label: "ภาษีประเมิน/ปี",
      a: `${formatNumber(results[0].annualTax, 0)} บาท`,
      b: `${formatNumber(results[1].annualTax, 0)} บาท`,
      delta: results[1].annualTax - results[0].annualTax,
      invertGood: true,
      suffix: " บาท",
    },
    {
      label: "ค่าเดินทางประเมิน/ปี",
      a: `${formatNumber(results[0].annualCommuteCost, 0)} บาท`,
      b: `${formatNumber(results[1].annualCommuteCost, 0)} บาท`,
      delta: results[1].annualCommuteCost - results[0].annualCommuteCost,
      invertGood: true,
      suffix: " บาท",
    },
    {
      label: "เวลาเดินทางไป-กลับ/ปี",
      a: `${formatNumber(results[0].annualCommuteHours, 0)} ชม.`,
      b: `${formatNumber(results[1].annualCommuteHours, 0)} ชม.`,
      delta: results[1].annualCommuteHours - results[0].annualCommuteHours,
      invertGood: true,
      suffix: " ชม.",
    },
    {
      label: "สุทธิหลังภาษี & ค่าเดินทาง/ปี",
      a: `${formatNumber(results[0].annualNetAfterCommute, 0)} บาท`,
      b: `${formatNumber(results[1].annualNetAfterCommute, 0)} บาท`,
      delta: diffNet,
      highlight: true,
      suffix: " บาท",
    },
    {
      label: "ค่าแรงจริง/ชม. (รวมเวลาเดินทาง)",
      a: `${formatBaht(results[0].trueHourlyRate)} บาท/ชม.`,
      b: `${formatBaht(results[1].trueHourlyRate)} บาท/ชม.`,
      delta: results[1].trueHourlyRate - results[0].trueHourlyRate,
      highlight: true,
      decimals: 2,
      suffix: " บาท/ชม.",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Inputs side-by-side with clear A/B visual separation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {([0, 1] as const).map((idx) => {
          const o = offers[idx];
          const res = results[idx];
          const isNew = idx === 1;
          const badge = isNew ? "B" : "A";
          return (
            <section
              key={idx}
              aria-label={`ตัวเลือก ${badge}`}
              className={`rounded-lg border p-4 flex flex-col gap-4 ${
                isNew
                  ? "border-border-strong bg-well/60"
                  : "border-border bg-surface"
              }`}
            >
              <div className="flex items-center gap-3 pb-3 border-b border-border">
                <span
                  className={`h-6 w-6 rounded-md font-mono text-xs font-semibold flex items-center justify-center shrink-0 ${
                    isNew
                      ? "bg-cta-bg text-cta-fg"
                      : "bg-well text-ink-secondary border border-border"
                  }`}
                >
                  {badge}
                </span>
                <input
                  type="text"
                  value={o.name}
                  onChange={(e) => updateOffer(idx, "name", e.target.value)}
                  className={`${inputClass} font-semibold min-w-0 flex-1`}
                  aria-label={`ชื่อตัวเลือกที่ ${badge}`}
                />
                <div className="text-right shrink-0 hidden sm:block">
                  <div className="text-xs text-ink-muted">สุทธิ/ปี</div>
                  <div className="font-mono text-xs font-semibold text-ink tabular-nums">
                    {formatNumber(res.annualNetAfterCommute, 0)} บาท
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-4">
                <Field label="เงินเดือน (บาท)">
                  <input
                    type="number"
                    min={0}
                    value={o.salary}
                    onChange={(e) => updateOffer(idx, "salary", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="โบนัส (เดือน/ปี)">
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={o.bonusMonths}
                    onChange={(e) => updateOffer(idx, "bonusMonths", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="ค่าตำแหน่ง/เบี้ยเลี้ยง/เดือน">
                  <input
                    type="number"
                    min={0}
                    value={o.monthlyAllowance}
                    onChange={(e) => updateOffer(idx, "monthlyAllowance", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="PVD นายจ้างสมทบ (%)">
                  <input
                    type="number"
                    min={0}
                    max={15}
                    step="0.5"
                    value={o.employerPvdPct}
                    onChange={(e) => updateOffer(idx, "employerPvdPct", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="ลาพักร้อน (วัน/ปี)">
                  <input
                    type="number"
                    min={0}
                    value={o.leaveDays}
                    onChange={(e) => updateOffer(idx, "leaveDays", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="WFH (วัน/สัปดาห์)">
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={o.wfhDaysPerWeek}
                    onChange={(e) => updateOffer(idx, "wfhDaysPerWeek", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="ค่าเดินทางไป-กลับ/วัน">
                  <input
                    type="number"
                    min={0}
                    value={o.commuteCostPerDay}
                    onChange={(e) => updateOffer(idx, "commuteCostPerDay", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="เวลาเดินทางไป-กลับ (นาที/วัน)">
                  <input
                    type="number"
                    min={0}
                    value={o.commuteMinPerDay}
                    onChange={(e) => updateOffer(idx, "commuteMinPerDay", Number(e.target.value) || 0)}
                    className={numberInputClass}
                  />
                </Field>
              </div>
            </section>
          );
        })}
      </div>

      {/* Comparison Table */}
      <div className={sectionClass}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-xs font-semibold text-ink">สรุปเปรียบเทียบ</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              ส่วนต่างสุทธิหลังภาษีและค่าเดินทาง:{" "}
              <strong className={diffNet >= 0 ? "text-positive font-mono tabular-nums" : "text-danger font-mono tabular-nums"}>
                {diffNet >= 0 ? "+" : ""}
                {formatNumber(diffNet, 0)} บาท/ปี ({diffPct >= 0 ? "+" : ""}
                {diffPct.toFixed(1)}%)
              </strong>
            </p>
          </div>
          <CopyButton text={copySummary} label="คัดลอกสรุป" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-ink-muted text-left">
                <th className="py-2 pr-3 font-medium">รายการ</th>
                <th className="py-2 pr-3 font-medium text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-well border border-border font-mono text-xs text-ink-secondary">
                      A
                    </span>
                    {offers[0].name}
                  </span>
                </th>
                <th className="py-2 pr-3 font-medium text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-cta-bg font-mono text-xs text-cta-fg">
                      B
                    </span>
                    {offers[1].name}
                  </span>
                </th>
                <th className="py-2 font-medium text-right">ส่วนต่าง (B−A)</th>
              </tr>
            </thead>
            <tbody>
              {metricRows.map((row) => {
                const isGood = row.invertGood ? row.delta < 0 : row.delta > 0;
                const isBad = row.invertGood ? row.delta > 0 : row.delta < 0;
                return (
                  <tr
                    key={row.label}
                    className={`border-b border-border/60 last:border-none ${
                      row.highlight ? "bg-well/60 font-semibold" : ""
                    }`}
                  >
                    <td className="py-2.5 px-2 text-ink">{row.label}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">{row.a}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">{row.b}</td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                        isGood ? "text-positive" : isBad ? "text-danger" : "text-ink-muted"
                      }`}
                    >
                      {row.delta === 0
                        ? "—"
                        : `${row.delta > 0 ? "+" : ""}${formatNumber(row.delta, row.decimals ?? 0)}${row.suffix}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
