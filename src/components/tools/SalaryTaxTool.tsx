"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryParam } from "@/lib/use-query-param";
import { useProfile } from "@/lib/profile";
import { calculateThaiTax, simulateExtraDeduction } from "@/lib/thai-tax";
import { formatBaht, formatNumber } from "@/lib/thai-baht";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, wellClass, sectionClass, numberInputClass } from "../ui/Field";

export function SalaryTaxTool() {
  const { profile, hydrated } = useProfile();
  const [initialized, setInitialized] = useState(false);

  const [monthlySalary, setMonthlySalary] = useState(String(profile.baseSalary));
  const [bonus, setBonus] = useState("0");
  const [otherIncome, setOtherIncome] = useState("0");
  const [pvdPct, setPvdPct] = useState(String(profile.pvdRate));
  const [ssoCap, setSsoCap] = useState(String(profile.ssoWageCap));

  const [dedTab, setDedTab] = useQueryParam<"family" | "insurance" | "invest" | "other">(
    "tab",
    "family",
    ["family", "insurance", "invest", "other"] as const
  );
  const [hasSpouse, setHasSpouse] = useState(false);
  const [childrenCount, setChildrenCount] = useState("0");
  const [childrenExtra, setChildrenExtra] = useState("0");
  const [parentsCount, setParentsCount] = useState("0");

  const [lifeIns, setLifeIns] = useState("0");
  const [healthIns, setHealthIns] = useState("0");
  const [parentsHealth, setParentsHealth] = useState("0");

  const [rmf, setRmf] = useState("0");
  const [pensionIns, setPensionIns] = useState("0");
  const [thaiEsg, setThaiEsg] = useState("0");

  const [homeLoan, setHomeLoan] = useState("0");
  const [otherDed, setOtherDed] = useState("0");
  const [donationEdu, setDonationEdu] = useState("0");
  const [donationGen, setDonationGen] = useState("0");

  const [simExtra, setSimExtra] = useState(30000);

  useEffect(() => {
    if (hydrated && !initialized) {
      setMonthlySalary(String(profile.baseSalary));
      setPvdPct(String(profile.pvdRate));
      setSsoCap(String(profile.ssoWageCap));
      setInitialized(true);
    }
  }, [hydrated, initialized, profile]);

  const salaryNum = Math.max(0, Number(monthlySalary) || 0);
  const pvdNum = Math.max(0, Number(pvdPct) || 0);
  const ssoCapNum = Math.max(0, Number(ssoCap) || 17500);
  const ssoMonthly = Math.min(salaryNum, ssoCapNum) * 0.05;
  const pvdAnnual = salaryNum * 12 * (pvdNum / 100);

  const taxInput = useMemo(
    () => ({
      monthlySalary: salaryNum,
      bonus: Number(bonus) || 0,
      otherIncome: Number(otherIncome) || 0,
      hasSpouseNoIncome: hasSpouse,
      childrenCount: Number(childrenCount) || 0,
      childrenExtra2561: Number(childrenExtra) || 0,
      parentsCount: Number(parentsCount) || 0,
      ssoMonthly,
      ssoAnnualCap: ssoCapNum * 0.05 * 12,
      pvdAnnual,
      lifeInsurance: Number(lifeIns) || 0,
      healthInsurance: Number(healthIns) || 0,
      parentsHealthInsurance: Number(parentsHealth) || 0,
      rmf: Number(rmf) || 0,
      pensionInsurance: Number(pensionIns) || 0,
      thaiEsg: Number(thaiEsg) || 0,
      homeLoanInterest: Number(homeLoan) || 0,
      otherDeductions: Number(otherDed) || 0,
      donationEducation: Number(donationEdu) || 0,
      donationGeneral: Number(donationGen) || 0,
    }),
    [
      salaryNum,
      bonus,
      otherIncome,
      hasSpouse,
      childrenCount,
      childrenExtra,
      parentsCount,
      ssoMonthly,
      ssoCapNum,
      pvdAnnual,
      lifeIns,
      healthIns,
      parentsHealth,
      rmf,
      pensionIns,
      thaiEsg,
      homeLoan,
      otherDed,
      donationEdu,
      donationGen,
    ]
  );

  const result = useMemo(() => calculateThaiTax(taxInput), [taxInput]);
  const sim = useMemo(() => simulateExtraDeduction(taxInput, simExtra), [taxInput, simExtra]);

  const summaryCopy = [
    `สรุปภาษีเงินได้บุคคลธรรมดา (ภ.ง.ด.91)`,
    `รายได้รวมทั้งปี: ${formatBaht(result.grossAnnualIncome)} บาท`,
    `หักค่าใช้จ่าย: ${formatBaht(result.expenseDeduction)} บาท`,
    `รวมค่าลดหย่อน: ${formatBaht(result.totalAllowances)} บาท`,
    `เงินได้สุทธิ: ${formatBaht(result.netTaxableIncome)} บาท`,
    `ภาษีทั้งปี: ${formatBaht(result.annualTax)} บาท (เฉลี่ย ${formatBaht(result.monthlyWithholdingTax)} บาท/เดือน)`,
    `ฐานภาษีสูงสุด: ${result.marginalRate}% | อัตราภาษีแท้จริง: ${result.effectiveRate.toFixed(2)}%`,
    `เงินเดือนสุทธิรับจริงโดยประมาณ: ${formatBaht(result.netMonthlyTakeHome)} บาท/เดือน`,
  ].join("\n");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left inputs — open paper */}
      <div className="lg:col-span-7 flex flex-col gap-6">
        <div>
          <h2 className="text-sm font-semibold text-ink mb-3">รายได้ & กองทุนประจำ</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="เงินเดือน/เดือน (บาท)" htmlFor="tx-salary">
              <input
                id="tx-salary"
                type="number"
                min={0}
                value={monthlySalary}
                onChange={(e) => setMonthlySalary(e.target.value)}
                className={numberInputClass}
              />
            </Field>
            <Field label="โบนัสทั้งปี (บาท)" htmlFor="tx-bonus">
              <input
                id="tx-bonus"
                type="number"
                min={0}
                value={bonus}
                onChange={(e) => setBonus(e.target.value)}
                className={numberInputClass}
              />
            </Field>
            <Field label="รายได้เสริมอื่นทั้งปี (บาท)" htmlFor="tx-other">
              <input
                id="tx-other"
                type="number"
                min={0}
                value={otherIncome}
                onChange={(e) => setOtherIncome(e.target.value)}
                className={numberInputClass}
              />
            </Field>
            <Field label="PVD ลูกจ้าง (%)" htmlFor="tx-pvd" hint={`${formatNumber(pvdAnnual)} บาท/ปี`}>
              <input
                id="tx-pvd"
                type="number"
                min={0}
                max={15}
                step="0.5"
                value={pvdPct}
                onChange={(e) => setPvdPct(e.target.value)}
                className={numberInputClass}
              />
            </Field>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
            <span>เพดานประกันสังคม:</span>
            {[
              { cap: "17500", label: "17,500 บาท (875 บาท/เดือน)" },
              { cap: "15000", label: "15,000 บาท (750 บาท/เดือน)" },
            ].map((item) => (
              <button
                key={item.cap}
                type="button"
                onClick={() => setSsoCap(item.cap)}
                className={`rounded-md border px-2 py-0.5 text-xs cursor-pointer ${
                  ssoCap === item.cap
                    ? "border-ink bg-well text-ink font-medium"
                    : "border-border hover:bg-well"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className={sectionClass}>
          <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-ink">ค่าลดหย่อน</h2>
            <SegmentedControl
              value={dedTab}
              onChange={setDedTab}
              options={[
                { value: "family", label: "ครอบครัว" },
                { value: "insurance", label: "ประกัน" },
                { value: "invest", label: "กองทุน/เกษียณ" },
                { value: "other", label: "บ้าน & บริจาค" },
              ]}
            />
          </div>

          {dedTab === "family" && (
            <div className="flex flex-col gap-4">
              <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasSpouse}
                  onChange={(e) => setHasSpouse(e.target.checked)}
                  className="accent-ink"
                />
                คู่สมรสไม่มีเงินได้ (+60,000 บาท)
              </label>
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <Field label="จำนวนบุตร" htmlFor="tx-child" hint="30,000 บาท">
                  <input
                    id="tx-child"
                    type="number"
                    min={0}
                    value={childrenCount}
                    onChange={(e) => setChildrenCount(e.target.value)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="บุตรคนที่ 2 ขึ้นไป (เกิดตั้งแต่ 2561)" htmlFor="tx-child2" hint="+30,000 บาท">
                  <input
                    id="tx-child2"
                    type="number"
                    min={0}
                    value={childrenExtra}
                    onChange={(e) => setChildrenExtra(e.target.value)}
                    className={numberInputClass}
                  />
                </Field>
                <Field label="บิดามารดา (สูงสุด 4 คน)" htmlFor="tx-parents" hint="30,000 บาท">
                  <input
                    id="tx-parents"
                    type="number"
                    min={0}
                    max={4}
                    value={parentsCount}
                    onChange={(e) => setParentsCount(e.target.value)}
                    className={numberInputClass}
                  />
                </Field>
              </div>
            </div>
            </div>
          )}

          {dedTab === "insurance" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <Field label="ประกันชีวิต" htmlFor="tx-life" hint="≤100,000 บาท">
                <input
                  id="tx-life"
                  type="number"
                  min={0}
                  value={lifeIns}
                  onChange={(e) => setLifeIns(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ประกันสุขภาพตนเอง" htmlFor="tx-health" hint="≤25,000 บาท">
                <input
                  id="tx-health"
                  type="number"
                  min={0}
                  value={healthIns}
                  onChange={(e) => setHealthIns(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ประกันสุขภาพพ่อแม่" htmlFor="tx-phealth" hint="≤15,000 บาท">
                <input
                  id="tx-phealth"
                  type="number"
                  min={0}
                  value={parentsHealth}
                  onChange={(e) => setParentsHealth(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <p className="sm:col-span-2 text-xs text-ink-muted">
                ประกันชีวิตและประกันสุขภาพตนเองรวมกันลดหย่อนได้สูงสุด 100,000 บาท
              </p>
            </div>
          )}

          {dedTab === "invest" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <Field label="RMF" htmlFor="tx-rmf" hint="≤30% รายได้">
                <input
                  id="tx-rmf"
                  type="number"
                  min={0}
                  value={rmf}
                  onChange={(e) => setRmf(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ประกันบำนาญ" htmlFor="tx-pension" hint="≤15%, ≤200,000 บาท">
                <input
                  id="tx-pension"
                  type="number"
                  min={0}
                  value={pensionIns}
                  onChange={(e) => setPensionIns(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ThaiESG" htmlFor="tx-esg" hint="≤30%, ≤300,000 บาท">
                <input
                  id="tx-esg"
                  type="number"
                  min={0}
                  value={thaiEsg}
                  onChange={(e) => setThaiEsg(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <p className="sm:col-span-2 text-xs text-ink-muted">
                กลุ่มเกษียณ (PVD + RMF + ประกันบำนาญ) รวมกันลดหย่อนได้สูงสุด 500,000 บาท ส่วน ThaiESG แยกวงเงินต่างหาก
              </p>
            </div>
          )}

          {dedTab === "other" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <Field label="ดอกเบี้ยบ้าน" htmlFor="tx-home" hint="≤100,000 บาท">
                <input
                  id="tx-home"
                  type="number"
                  min={0}
                  value={homeLoan}
                  onChange={(e) => setHomeLoan(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="ลดหย่อนอื่นๆ (เช่น Easy E-Receipt)" htmlFor="tx-othded">
                <input
                  id="tx-othded"
                  type="number"
                  min={0}
                  value={otherDed}
                  onChange={(e) => setOtherDed(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="บริจาคการศึกษา/รพ. (สิทธิ 2 เท่า)" htmlFor="tx-donedu" hint="≤10% สุทธิ">
                <input
                  id="tx-donedu"
                  type="number"
                  min={0}
                  value={donationEdu}
                  onChange={(e) => setDonationEdu(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="บริจาคทั่วไป (1 เท่า)" htmlFor="tx-dongen" hint="≤10% สุทธิ">
                <input
                  id="tx-dongen"
                  type="number"
                  min={0}
                  value={donationGen}
                  onChange={(e) => setDonationGen(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
            </div>
          )}

          {/* Cap warnings */}
          {result.deductionBreakdown.some((d) => d.capNote) && (
            <div className="mt-4 rounded-md border border-warning/30 bg-warning-soft p-2.5 text-xs text-warning flex flex-col gap-1">
              {result.deductionBreakdown
                .filter((d) => d.capNote)
                .map((d) => (
                  <div key={d.key}>
                    • {d.label}: ใช้สิทธิได้ {formatNumber(d.allowed)} บาท ({d.capNote})
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Extra Deduction Simulator */}
        <div className={sectionClass}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-sm font-semibold text-ink">จำลองเพิ่มลดหย่อน</h2>
            <span className="font-mono text-xs font-medium text-ink tabular-nums">
              +{formatNumber(simExtra)} บาท
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={300000}
            step={5000}
            value={simExtra}
            onChange={(e) => setSimExtra(Number(e.target.value))}
            className="w-full accent-ink cursor-pointer"
            aria-label="จำนวนเงินลดหย่อนเพิ่มเติม"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-secondary">
              ประหยัดภาษีได้{" "}
              <strong className="font-mono text-positive tabular-nums">
                {formatBaht(sim.taxSaved, 0)} บาท
              </strong>
            </span>
            <span className="text-ink-muted tabular-nums">
              คิดเป็นผลตอบแทนภาษีทันที {sim.effectiveDiscountPct.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Right results — recessed ledger */}
      <div className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-20">
        <div className={wellClass}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-ink">ผลลัพธ์ภาษี</h2>
            <CopyButton text={summaryCopy} label="คัดลอกสรุป" variant="primary" />
          </div>

          <div className="pb-4 mb-4 border-b border-border">
            <div className="text-xs text-ink-secondary">เงินเดือนสุทธิรับจริงต่อเดือน</div>
            <div className="font-mono text-[32px] font-semibold text-ink tabular-nums mt-1">
              {formatBaht(result.netMonthlyTakeHome)}{" "}
              <span className="text-sm font-normal text-ink-secondary">บาท</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 text-xs pb-4 mb-4 border-b border-border">
            <div className="flex justify-between">
              <span className="text-ink-secondary">ประกันสังคมต่อเดือน</span>
              <span className="font-mono tabular-nums">-{formatBaht(result.annualSso / 12, 0)} บาท</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">PVD ต่อเดือน</span>
              <span className="font-mono tabular-nums">-{formatBaht(result.annualPvd / 12, 0)} บาท</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">ภาษีเฉลี่ยต่อเดือน</span>
              <span className="font-mono tabular-nums">-{formatBaht(result.monthlyWithholdingTax, 0)} บาท</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-secondary">รายได้รวมทั้งปี</span>
              <span className="font-mono tabular-nums">{formatBaht(result.grossAnnualIncome, 0)} บาท</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">หักค่าใช้จ่าย (50% ไม่เกิน 100,000 บาท)</span>
              <span className="font-mono tabular-nums">-{formatBaht(result.expenseDeduction, 0)} บาท</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">รวมค่าลดหย่อน</span>
              <span className="font-mono tabular-nums">-{formatBaht(result.totalAllowances, 0)} บาท</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-border font-medium">
              <span>เงินได้สุทธิ (นำมาคิดภาษี)</span>
              <span className="font-mono tabular-nums">{formatBaht(result.netTaxableIncome, 0)} บาท</span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-border">
              <span className="font-semibold text-ink">ภาษีที่ต้องจ่ายทั้งปี</span>
              <span className="font-mono text-xl font-semibold text-ink tabular-nums">
                {formatBaht(result.annualTax, 0)} บาท
              </span>
            </div>
            <div className="flex justify-between text-xs text-ink-muted">
              <span>ฐานภาษีสูงสุด</span>
              <span className="font-mono tabular-nums">{result.marginalRate}%</span>
            </div>
            <div className="flex justify-between text-xs text-ink-muted">
              <span>อัตราภาษีแท้จริง</span>
              <span className="font-mono tabular-nums">{result.effectiveRate.toFixed(2)}%</span>
            </div>
          </div>
        </div>

        <div className={sectionClass}>
          <h2 className="text-sm font-semibold text-ink mb-2.5">ขั้นบันไดภาษี</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-ink-muted text-left">
                  <th className="py-1.5 pr-2 font-medium">ช่วงเงินได้สุทธิ</th>
                  <th className="py-1.5 pr-2 font-medium text-right">อัตรา</th>
                  <th className="py-1.5 pr-2 font-medium text-right">ฐานที่ถูกคิด</th>
                  <th className="py-1.5 font-medium text-right">ภาษี</th>
                </tr>
              </thead>
              <tbody>
                {result.brackets.map((b) => (
                  <tr
                    key={b.label}
                    className={`border-b border-border/50 last:border-none ${
                      b.taxableAmount > 0 ? "text-ink font-medium" : "text-ink-muted"
                    }`}
                  >
                    <td className="py-1.5 pr-2 font-mono whitespace-nowrap">{b.label}</td>
                    <td className="py-1.5 pr-2 text-right font-mono tabular-nums">{b.rate}%</td>
                    <td className="py-1.5 pr-2 text-right font-mono tabular-nums">
                      {b.taxableAmount > 0 ? formatNumber(b.taxableAmount, 0) : "—"}
                    </td>
                    <td className="py-1.5 text-right font-mono tabular-nums">
                      {b.taxAmount > 0 ? formatNumber(b.taxAmount, 0) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
