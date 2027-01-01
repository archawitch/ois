"use client";

import { useMemo, useState } from "react";
import { useQueryParam } from "@/lib/use-query-param";
import { calculateFlatRateLoan, calculateHomeLoan } from "@/lib/loan";
import { formatBaht, formatNumber } from "@/lib/thai-baht";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, wellClass, numberInputClass } from "../ui/Field";

const LOAN_TABS = ["home", "car"] as const;

export function LoanCalculatorTool() {
  const [mode, setMode] = useQueryParam<"home" | "car">("tab", "home", LOAN_TABS);

  // Home loan (Effective / reducing balance)
  const [principal, setPrincipal] = useState("3000000");
  const [homeRate, setHomeRate] = useState("3.5");
  const [years, setYears] = useState("30");
  const [extraMonthly, setExtraMonthly] = useState("5000");

  // Car loan (Flat rate)
  const [carPrice, setCarPrice] = useState("850000");
  const [downMode, setDownMode] = useState<"pct" | "baht">("pct");
  const [downValue, setDownValue] = useState("20");
  const [flatRate, setFlatRate] = useState("2.49");
  const [months, setMonths] = useState("60");
  const [includeVat, setIncludeVat] = useState(false);

  const homeResult = useMemo(
    () =>
      calculateHomeLoan({
        principal: Number(principal) || 0,
        annualRatePct: Number(homeRate) || 0,
        years: Number(years) || 1,
        extraMonthlyPayment: Number(extraMonthly) || 0,
      }),
    [principal, homeRate, years, extraMonthly]
  );

  const carDownBaht = useMemo(() => {
    const p = Number(carPrice) || 0;
    const v = Number(downValue) || 0;
    return downMode === "pct" ? p * (v / 100) : v;
  }, [carPrice, downMode, downValue]);

  const carResult = useMemo(
    () =>
      calculateFlatRateLoan({
        price: Number(carPrice) || 0,
        downPayment: carDownBaht,
        flatAnnualRatePct: Number(flatRate) || 0,
        months: Number(months) || 12,
        includeVat7: includeVat,
      }),
    [carPrice, carDownBaht, flatRate, months, includeVat]
  );

  const savedYears = Math.floor(homeResult.monthsSaved / 12);
  const savedRemainMonths = homeResult.monthsSaved % 12;

  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: "home", label: "ผ่อนบ้าน (ลดต้นลดดอก)" },
          { value: "car", label: "ผ่อนรถ / สินเชื่อ (ดอกเบี้ยคงที่)" },
        ]}
      />

      {mode === "home" ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="วงเงินกู้ (บาท)" htmlFor="ln-prin">
                <input
                  id="ln-prin"
                  type="number"
                  min={0}
                  step="10000"
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ดอกเบี้ยต่อปี (%)" htmlFor="ln-rate">
                <input
                  id="ln-rate"
                  type="number"
                  min={0}
                  step="0.05"
                  value={homeRate}
                  onChange={(e) => setHomeRate(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ระยะเวลากู้ (ปี)" htmlFor="ln-years">
                <input
                  id="ln-years"
                  type="number"
                  min={1}
                  max={40}
                  value={years}
                  onChange={(e) => setYears(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ลองโปะเพิ่มต่อเดือน (บาท)" htmlFor="ln-extra">
                <input
                  id="ln-extra"
                  type="number"
                  min={0}
                  step="500"
                  value={extraMonthly}
                  onChange={(e) => setExtraMonthly(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
            </div>

            <div className={`${wellClass} lg:col-span-6 flex flex-col gap-3`}>
              <div className="pb-3 border-b border-border">
                <div className="text-xs text-ink-secondary">ค่างวดขั้นต่ำต่อเดือน</div>
                <div className="font-mono text-[32px] font-semibold text-ink tabular-nums">
                  {formatBaht(homeResult.monthlyPayment, 0)}{" "}
                  <span className="text-xs font-normal text-ink-secondary">บาท/เดือน</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs py-1">
                <div>
                  <div className="text-xs text-ink-muted">ดอกเบี้ยรวม (จ่ายปกติ)</div>
                  <div className="font-mono text-sm font-semibold tabular-nums mt-0.5">
                    {formatNumber(homeResult.totalInterestBase, 0)} บาท
                  </div>
                </div>
                <div>
                  <div className="text-xs text-positive">ประหยัดดอกเบี้ยได้</div>
                  <div className="font-mono text-sm font-semibold text-positive tabular-nums mt-0.5">
                    {formatNumber(homeResult.interestSaved, 0)} บาท
                  </div>
                </div>
              </div>

              <div className="text-xs text-ink-secondary flex flex-wrap justify-between gap-2 pt-1 border-t border-border">
                <span>
                  ผ่อนหมดใน:{" "}
                  <strong className="font-mono text-ink tabular-nums">
                    {(homeResult.totalMonthsWithExtra / 12).toFixed(1)} ปี
                  </strong>{" "}
                  ({homeResult.totalMonthsWithExtra} งวด)
                </span>
                {homeResult.monthsSaved > 0 && (
                  <span className="text-positive font-medium">
                    เร็วขึ้น {savedYears > 0 ? `${savedYears} ปี ` : ""}
                    {savedRemainMonths} เดือน
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-5">
            <h2 className="text-sm font-semibold text-ink mb-3">ตารางสรุปรายปี (รวมโปะเพิ่ม)</h2>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-canvas">
                  <tr className="border-b border-border text-ink-muted text-left">
                    <th className="py-2 pr-3 font-medium">ปีที่</th>
                    <th className="py-2 pr-3 font-medium text-right">ตัดเงินต้น (บาท)</th>
                    <th className="py-2 pr-3 font-medium text-right">ดอกเบี้ย (บาท)</th>
                    <th className="py-2 font-medium text-right">ยอดหนี้คงเหลือ (บาท)</th>
                  </tr>
                </thead>
                <tbody>
                  {homeResult.yearlySchedule.map((row) => (
                    <tr key={row.year} className="border-b border-border/50 last:border-none">
                      <td className="py-2 pr-3 font-mono tabular-nums">{row.year}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">
                        {formatNumber(row.principalPaid, 0)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-ink-secondary">
                        {formatNumber(row.interestPaid, 0)}
                      </td>
                      <td className="py-2 text-right font-mono font-medium tabular-nums">
                        {formatNumber(row.endingBalance, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="ราคารถ / สินค้า (บาท)" htmlFor="car-price">
                <input
                  id="car-price"
                  type="number"
                  min={0}
                  step="10000"
                  value={carPrice}
                  onChange={(e) => setCarPrice(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field
                label="เงินดาวน์"
                hint={`=${formatNumber(carDownBaht, 0)} บาท`}
                htmlFor="car-down"
              >
                <div className="flex gap-2">
                  <input
                    id="car-down"
                    type="number"
                    min={0}
                    value={downValue}
                    onChange={(e) => setDownValue(e.target.value)}
                    className={numberInputClass}
                  />
                  <select
                    value={downMode}
                    onChange={(e) => setDownMode(e.target.value as "pct" | "baht")}
                    aria-label="หน่วยเงินดาวน์"
                    className="rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-ink shrink-0"
                  >
                    <option value="pct">%</option>
                    <option value="baht">บาท</option>
                  </select>
                </div>
              </Field>
              <Field label="ดอกเบี้ยคงที่ Flat Rate (%/ปี)" htmlFor="car-rate">
                <input
                  id="car-rate"
                  type="number"
                  min={0}
                  step="0.05"
                  value={flatRate}
                  onChange={(e) => setFlatRate(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ระยะเวลาผ่อน (งวด/เดือน)" htmlFor="car-months">
                <select
                  id="car-months"
                  value={months}
                  onChange={(e) => setMonths(e.target.value)}
                  className={numberInputClass}
                >
                  {[24, 36, 48, 60, 72, 84].map((m) => (
                    <option key={m} value={m}>
                      {m} งวด ({m / 12} ปี)
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={includeVat}
                onChange={(e) => setIncludeVat(e.target.checked)}
                className="accent-ink"
              />
              บวก VAT 7% ในค่างวด (สำหรับรถมือสอง / เช่าซื้อนิติบุคคล)
            </label>
          </div>

          <div className={`${wellClass} lg:col-span-6 flex flex-col gap-3`}>
            <div className="pb-3 border-b border-border">
              <div className="text-xs text-ink-secondary">ค่างวดต่อเดือน</div>
              <div className="font-mono text-[32px] font-semibold text-ink tabular-nums">
                {formatBaht(carResult.monthlyPayment)}{" "}
                <span className="text-xs font-normal text-ink-secondary">บาท/เดือน</span>
              </div>
              {includeVat && (
                <div className="text-xs text-ink-muted font-mono tabular-nums mt-0.5">
                  ก่อน VAT {formatBaht(carResult.monthlyBeforeVat)} + VAT {formatBaht(carResult.monthlyVat)}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-secondary">ยอดจัดไฟแนนซ์</span>
                <span className="font-mono tabular-nums">{formatBaht(carResult.financedAmount, 0)} บาท</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">ดอกเบี้ยรวมตลอดสัญญา</span>
                <span className="font-mono tabular-nums">{formatBaht(carResult.totalInterest, 0)} บาท</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-border">
                <span className="text-ink-secondary">เทียบเท่าดอกเบี้ยลดต้นลดดอก (EIR)</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {carResult.equivalentEirPct.toFixed(2)}% / ปี
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
