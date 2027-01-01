"use client";

import { useMemo, useState } from "react";
import { Undo2, Trash2 } from "lucide-react";
import { useQueryParam } from "@/lib/use-query-param";
import { autoSwapKeyboardLayout, convertEnToTh, convertThToEn } from "@/lib/kedmanee";
import { parseTableInput, formatTable, type DetectedTableFormat } from "@/lib/table-parser";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { buttonSecondaryClass } from "../ui/Field";

function countThaiWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  try {
    if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
      const seg = new Intl.Segmenter("th", { granularity: "word" });
      let count = 0;
      for (const s of seg.segment(trimmed)) {
        if (s.isWordLike) count++;
      }
      return count;
    }
  } catch {
    // Fallback
  }
  return trimmed.split(/\s+/).length;
}

const DETECTED_LABEL: Record<DetectedTableFormat, string> = {
  md: "Markdown",
  tsv: "TSV (Excel)",
  csv: "CSV",
  empty: "",
};

const TXT_TABS = ["text", "table"] as const;

export function TextToolsTool() {
  const [tab, setTab] = useQueryParam<"text" | "table">("tab", "text", TXT_TABS);
  const [text, setText] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const [tableInput, setTableInput] = useState("ชื่อ\tแผนก\tเงินเดือน\nเอก\tการตลาด\t35000\nมิ้นท์\tบัญชี\t42000");
  const [tableFormat, setTableFormat] = useState<"md" | "csv" | "json">("md");

  const stats = useMemo(() => {
    const chars = text.length;
    const words = countThaiWords(text);
    const lines = text ? text.split(/\r?\n/).length : 0;
    const bytes = new TextEncoder().encode(text).length;
    return { chars, words, lines, bytes };
  }, [text]);

  const applyTransform = (fn: (prev: string) => string, message: string) => {
    setHistory((h) => [...h.slice(-19), text]);
    setText(fn(text));
    setNotice(message);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setText(prev);
    setNotice("ย้อนกลับเรียบร้อย");
  };

  const parsedTable = useMemo(() => parseTableInput(tableInput), [tableInput]);
  const tableOutput = useMemo(
    () => formatTable(parsedTable.rows, tableFormat),
    [parsedTable.rows, tableFormat]
  );

  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "text", label: "ล้างข้อความ & เกษมณี" },
          { value: "table", label: "แปลงตาราง (Excel / CSV / MD / JSON)" },
        ]}
      />

      {tab === "text" ? (
        <div className={`flex flex-col gap-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-ink-secondary">
            <div className="flex flex-wrap gap-3 tabular-nums">
              <span>{stats.chars} ตัวอักษร</span>
              <span>{stats.words} คำ</span>
              <span>{stats.lines} บรรทัด</span>
            </div>
            <div className="flex items-center gap-2">
              {notice && <span className="text-ink font-sans">{notice}</span>}
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className={buttonSecondaryClass}
              >
                <Undo2 className="w-3.5 h-3.5" /> ย้อนกลับ
              </button>
              <CopyButton text={text} label="คัดลอก" variant="primary" />
              <button
                type="button"
                onClick={() => applyTransform(() => "", "ล้างข้อความแล้ว")}
                className={buttonSecondaryClass}
                aria-label="ล้างข้อความ"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="วางข้อความที่นี่ เช่น l;ylfu (ลองกดสลับ EN↔TH เกษมณี) หรือวางข้อความที่ก๊อปมาจาก PDF..."
            className="min-h-[220px] w-full rounded-md border border-border bg-canvas p-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none font-mono"
          />

          <div className="flex flex-col gap-2 pt-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const { result, direction } = autoSwapKeyboardLayout(text);
                  applyTransform(
                    () => result,
                    direction === "en-to-th" ? "สลับแป้น EN → TH แล้ว" : "สลับแป้น TH → EN แล้ว"
                  );
                }}
                className="rounded-md border border-ink bg-well px-2.5 py-1.5 text-xs font-medium text-ink hover:opacity-90 cursor-pointer"
              >
                แก้ลืมเปลี่ยนภาษา (อัตโนมัติ)
              </button>
              <button
                type="button"
                onClick={() => applyTransform(convertEnToTh, "แปลง EN → TH แล้ว")}
                className={buttonSecondaryClass}
              >
                EN → TH
              </button>
              <button
                type="button"
                onClick={() => applyTransform(convertThToEn, "แปลง TH → EN แล้ว")}
                className={buttonSecondaryClass}
              >
                TH → EN
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (s) =>
                      s
                        .split(/\r?\n/)
                        .map((l) => l.trim())
                        .filter(Boolean)
                        .join("\n"),
                    "ลบบรรทัดว่างแล้ว"
                  )
                }
                className={buttonSecondaryClass}
              >
                ลบบรรทัดว่าง
              </button>
              <button
                type="button"
                onClick={() =>
                  applyTransform((s) => s.replace(/\r?\n+/g, " ").replace(/[ \t]{2,}/g, " ").trim(), "รวมเป็นย่อหน้าเดียวแล้ว")
                }
                className={buttonSecondaryClass}
              >
                รวมบรรทัดขาดจาก PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (s) =>
                      s
                        .split(/\r?\n/)
                        .map((l) => l.replace(/[ \t]+/g, " ").trim())
                        .join("\n"),
                    "ลบช่องว่างเกินแล้ว"
                  )
                }
                className={buttonSecondaryClass}
              >
                ลบช่องว่างเกิน
              </button>
              <button
                type="button"
                onClick={() => {
                  const lines = text.split(/\r?\n/);
                  const uniq = Array.from(new Set(lines));
                  const removed = lines.length - uniq.length;
                  applyTransform(() => uniq.join("\n"), `ลบบรรทัดซ้ำ ${removed} บรรทัด`);
                }}
                className={buttonSecondaryClass}
              >
                ลบบรรทัดซ้ำ
              </button>
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (s) =>
                      s
                        .split(/\r?\n/)
                        .sort((a, b) => a.localeCompare(b, "th"))
                        .join("\n"),
                    "เรียง ก–ฮ / A–Z แล้ว"
                  )
                }
                className={buttonSecondaryClass}
              >
                เรียง ก–ฮ / A–Z
              </button>
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (s) => s.split(/\r?\n/).reverse().join("\n"),
                    "กลับลำดับบรรทัดแล้ว"
                  )
                }
                className={buttonSecondaryClass}
              >
                กลับลำดับ
              </button>
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (s) =>
                      s
                        .split(/\r?\n/)
                        .filter((l) => l.trim())
                        .map((l) => `• ${l.replace(/^[•\-*\d.]+\s*/, "")}`)
                        .join("\n"),
                    "ใส่ Bullet แล้ว"
                  )
                }
                className={buttonSecondaryClass}
              >
                ใส่ • Bullet
              </button>
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (s) =>
                      s
                        .split(/\r?\n/)
                        .filter((l) => l.trim())
                        .map((l, i) => `${i + 1}. ${l.replace(/^[•\-*\d.]+\s*/, "")}`)
                        .join("\n"),
                    "ใส่เลขลำดับแล้ว"
                  )
                }
                className={buttonSecondaryClass}
              >
                ใส่เลข 1. 2. 3.
              </button>
              <button
                type="button"
                onClick={() =>
                  applyTransform(
                    (s) =>
                      s
                        .split(/\r?\n/)
                        .map((l) => l.trim())
                        .filter(Boolean)
                        .map((l) => `'${l}'`)
                        .join(", "),
                    "ครอบ '...' + คอมม่าแล้ว"
                  )
                }
                className={buttonSecondaryClass}
              >
                &lsquo;...&rsquo;, สำหรับ SQL
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="tbl-in" className="text-xs font-semibold text-ink">
                วางตารางจาก Excel (TSV), CSV หรือ Markdown
              </label>
              {parsedTable.detectedFormat !== "empty" && (
                <span className="text-xs text-ink-muted">
                  ตรวจพบ: {DETECTED_LABEL[parsedTable.detectedFormat]}
                </span>
              )}
            </div>
            <textarea
              id="tbl-in"
              value={tableInput}
              onChange={(e) => setTableInput(e.target.value)}
              className="min-h-[260px] w-full rounded-md border border-border bg-canvas p-3 text-xs font-mono focus:border-ink focus:outline-none"
            />
          </div>

          <div className={`flex flex-col gap-2`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                value={tableFormat}
                onChange={setTableFormat}
                options={[
                  { value: "md", label: "Markdown" },
                  { value: "csv", label: "CSV" },
                  { value: "json", label: "JSON" },
                ]}
              />
              <CopyButton text={tableOutput} label="คัดลอก" variant="primary" />
            </div>
            <textarea
              readOnly
              value={tableOutput}
              className="min-h-[260px] w-full rounded-md border border-border bg-well p-3 text-xs font-mono focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}
