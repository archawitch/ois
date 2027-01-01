"use client";

import { useMemo, useState } from "react";
import { useQueryParam } from "@/lib/use-query-param";
import { formatBaht, numberToThaiBaht } from "@/lib/thai-baht";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, wellClass, numberInputClass } from "../ui/Field";

const WHT_PRESETS = [
  { value: "0", label: "ไม่หัก" },
  { value: "1", label: "1% ขนส่ง" },
  { value: "3", label: "3% บริการ" },
  { value: "5", label: "5% เช่า" },
];

export function VatWhtTool() {
  const [amountStr, setAmountStr] = useState("10000");
  const [mode, setMode] = useQueryParam<"exclude" | "include">("mode", "exclude", ["exclude", "include"] as const);
  const [vatRateStr, setVatRateStr] = useState("7");
  const [whtRateStr, setWhtRateStr] = useState("3");

  const result = useMemo(() => {
    const raw = Math.max(0, Number(amountStr) || 0);
    const vatRate = Math.max(0, Number(vatRateStr) || 0) / 100;
    const whtRate = Math.max(0, Number(whtRateStr) || 0) / 100;

    const base = mode === "exclude" ? raw : raw / (1 + vatRate);
    const vat = base * vatRate;
    const gross = base + vat;
    const wht = base * whtRate;
    const netPayable = gross - wht;

    return { base, vat, gross, wht, netPayable };
  }, [amountStr, mode, vatRateStr, whtRateStr]);

  const grossBahtText = numberToThaiBaht(result.gross);
  const netBahtText = numberToThaiBaht(result.netPayable);

  const summaryText = [
    `ยอดก่อน VAT: ${formatBaht(result.base)} บาท`,
    `VAT ${vatRateStr}%: ${formatBaht(result.vat)} บาท`,
    `ยอดรวม VAT: ${formatBaht(result.gross)} บาท (${grossBahtText})`,
    ...(Number(whtRateStr) > 0
      ? [
          `หัก ณ ที่จ่าย ${whtRateStr}%: -${formatBaht(result.wht)} บาท`,
          `ยอดโอนสุทธิ: ${formatBaht(result.netPayable)} บาท (${netBahtText})`,
        ]
      : []),
  ].join("\n");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 flex flex-col gap-4">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: "exclude", label: "ราคายังไม่รวม VAT" },
            { value: "include", label: "ราคารวม VAT แล้ว" },
          ]}
        />

        <Field label="จำนวนเงิน (บาท)" htmlFor="vw-amt">
          <input
            id="vw-amt"
            type="number"
            min={0}
            step="any"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className={`${numberInputClass} text-xl`}
          />
        </Field>

        <Field label="อัตรา VAT (%)" htmlFor="vw-vat">
          <input
            id="vw-vat"
            type="number"
            min={0}
            step="0.5"
            value={vatRateStr}
            onChange={(e) => setVatRateStr(e.target.value)}
            className={numberInputClass}
          />
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-ink-secondary">หัก ณ ที่จ่าย (WHT)</span>
          <div className="flex flex-wrap gap-2">
            {WHT_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setWhtRateStr(p.value)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  whtRateStr === p.value
                    ? "border-ink bg-well text-ink font-medium"
                    : "border-border bg-surface text-ink-secondary hover:bg-well"
                }`}
              >
                {p.label}
              </button>
            ))}
            <input
              type="number"
              min={0}
              step="0.5"
              value={whtRateStr}
              onChange={(e) => setWhtRateStr(e.target.value)}
              aria-label="อัตราหัก ณ ที่จ่ายกำหนดเอง"
              className={`${numberInputClass} w-20 py-1.5 text-xs`}
            />
          </div>
        </div>
      </div>

      <div className={`${wellClass} lg:col-span-7 flex flex-col gap-4`}>
        <h2 className="text-sm font-semibold text-ink">สรุปตัวเลข</h2>

        <div className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <span className="text-ink-secondary">ยอดก่อน VAT </span>
            <span className="font-mono tabular-nums">{formatBaht(result.base)} บาท</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-secondary">ภาษีมูลค่าเพิ่ม (VAT {vatRateStr}%)</span>
            <span className="font-mono tabular-nums">+{formatBaht(result.vat)} บาท</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-border font-medium">
            <span>ยอดรวม VAT </span>
            <span className="font-mono tabular-nums">{formatBaht(result.gross)} บาท</span>
          </div>
          <div className="flex justify-between text-xs text-ink-muted -mt-1">
            <span className="truncate pr-2">{grossBahtText}</span>
            <CopyButton text={grossBahtText} label="คัดลอก" variant="ghost" />
          </div>
          <div className="flex justify-between pt-2 border-t border-border text-ink-secondary">
            <span>หัก ณ ที่จ่าย ({whtRateStr}% ของฐานก่อน VAT)</span>
            <span className="font-mono tabular-nums text-danger">-{formatBaht(result.wht)} บาท</span>
          </div>
          <div className="pt-3 mt-1 border-t border-border-strong flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">ยอดจ่ายสุทธิ </span>
              <span className="font-mono text-[32px] font-semibold text-ink tabular-nums">
                {formatBaht(result.netPayable)} <span className="text-xs font-normal text-ink-secondary">บาท</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-ink-secondary">
              <span>{netBahtText}</span>
              <CopyButton text={netBahtText} label="คัดลอก" variant="ghost" />
            </div>
            <CopyButton text={summaryText} label="คัดลอกทั้งหมด" variant="primary" className="w-full mt-2" />
          </div>
        </div>
      </div>
    </div>
  );
}
