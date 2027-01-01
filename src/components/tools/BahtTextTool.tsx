"use client";

import { useMemo } from "react";
import { useQueryParam } from "@/lib/use-query-param";
import { formatBaht, numberToEnglishBaht, numberToThaiBaht } from "@/lib/thai-baht";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, wellClass, numberInputClass } from "../ui/Field";
import { useState } from "react";

const BT_TABS = ["single", "batch"] as const;

export function BahtTextTool() {
  const [mode, setMode] = useQueryParam<"single" | "batch">("tab", "single", BT_TABS);
  const [singleInput, setSingleInput] = useState("35420.75");
  const [batchInput, setBatchInput] = useState("1500\n12500.50\n1000001\n99.25");

  const parsedNum = useMemo(() => {
    const clean = singleInput.replace(/,/g, "").trim();
    if (!clean) return NaN;
    return Number(clean);
  }, [singleInput]);

  const thText = Number.isFinite(parsedNum) ? numberToThaiBaht(parsedNum) : "";
  const enText = Number.isFinite(parsedNum) ? numberToEnglishBaht(parsedNum) : "";
  const formatted = Number.isFinite(parsedNum) ? formatBaht(parsedNum) : "";

  const batchLines = useMemo(() => {
    return batchInput.split(/\r?\n/).map((raw) => {
      const clean = raw.replace(/,/g, "").trim();
      if (!clean) return "";
      const n = Number(clean);
      if (!Number.isFinite(n)) return "(ตัวเลขไม่ถูกต้อง)";
      return numberToThaiBaht(n);
    });
  }, [batchInput]);

  const batchOutput = batchLines.join("\n");

  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: "single", label: "แปลงทีละจำนวน" },
          { value: "batch", label: "แปลงหลายบรรทัด (Excel)" },
        ]}
      />

      {mode === "single" ? (
        <div className="flex flex-col gap-4">
          <div className="">
            <Field label="กรอกจำนวนเงิน (ใส่คอมม่าได้)" htmlFor="bt-input">
              <input
                id="bt-input"
                type="text"
                inputMode="decimal"
                value={singleInput}
                onChange={(e) => setSingleInput(e.target.value)}
                placeholder="เช่น 125000.50"
                className={`${numberInputClass} text-xl py-3`}
              />
            </Field>
          </div>

          <div className="flex flex-col gap-3">
            {[
              { label: "คำอ่านภาษาไทย", value: thText },
              { label: "คำอ่านภาษาอังกฤษ", value: enText },
              { label: "ตัวเลขจัดรูปแบบ", value: formatted },
            ].map((row) => (
              <div key={row.label} className={`flex items-start justify-between gap-3`}>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-ink-muted">{row.label}</div>
                  <div className="text-sm font-medium text-ink mt-1 break-words">{row.value || "—"}</div>
                </div>
                <CopyButton text={row.value} label="คัดลอก" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={`flex flex-col gap-2`}>
            <div className="flex items-center justify-between">
              <label htmlFor="bt-batch-in" className="text-xs font-semibold text-ink">
                วางคอลัมน์ตัวเลข (1 ค่าต่อ 1 บรรทัด)
              </label>
              <span className="text-xs font-mono text-ink-muted tabular-nums">
                {batchInput.split(/\r?\n/).filter((l) => l.trim()).length} บรรทัด
              </span>
            </div>
            <textarea
              id="bt-batch-in"
              value={batchInput}
              onChange={(e) => setBatchInput(e.target.value)}
              className="min-h-[260px] w-full rounded-md border border-border bg-canvas p-3 text-sm font-mono tabular-nums focus:border-ink focus:outline-none"
            />
          </div>

          <div className={`${wellClass} flex flex-col gap-2`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">ผลลัพธ์ (วางกลับ Excel ได้ทันที)</span>
              <CopyButton text={batchOutput} label="คัดลอกทั้งหมด" variant="primary" />
            </div>
            <textarea
              readOnly
              value={batchOutput}
              className="min-h-[260px] w-full rounded-md border border-border bg-well p-3 text-sm text-ink focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}
