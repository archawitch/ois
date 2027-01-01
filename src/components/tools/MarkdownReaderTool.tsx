"use client";

import React, { useMemo, useRef, useState } from "react";
import { Upload, Printer, Download, Trash2, List } from "lucide-react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { useQueryParam } from "@/lib/use-query-param";
import { downloadText } from "@/lib/storage";
import {
  extractHeadings,
  parseMarkdown,
  type MarkdownBlock,
  type MarkdownInline,
  type TableAlign,
} from "@/lib/markdown";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { buttonSecondaryClass } from "../ui/Field";

const SAMPLE_MD = `# คู่มือส่งมอบงานประจำเดือน

เอกสารตัวอย่างสำหรับลองเปิดไฟล์ \`.md\` หรือวางข้อความ Markdown เพื่ออ่านแบบสะอาดตา

> ข้อมูลทั้งหมดประมวลผลในเบราว์เซอร์เครื่องนี้เท่านั้น ไม่มีการอัปโหลดไปเซิร์ฟเวอร์

## รายการตรวจก่อนส่ง

- [x] สรุปตัวเลขรายรับ-รายจ่ายประจำเดือน
- [x] ตรวจสอบใบกำกับภาษีและหัก ณ ที่จ่าย
- [ ] ส่งไฟล์ให้หัวหน้าทีมรีวิวภายในวันศุกร์

## ตารางสรุปกำหนดส่ง

| รายการ | ผู้รับผิดชอบ | กำหนดส่ง |
| :--- | :---: | ---: |
| รายงานการเงิน | ทีมบัญชี | วันที่ 5 |
| แผนงานเดือนถัดไป | หัวหน้าทีม | วันที่ 10 |
| สรุปโอที | HR | วันที่ 20 |

## ตัวอย่างคำสั่งสั้น

\`\`\`bash
npm run build
\`\`\`

ดูรายละเอียดเพิ่มเติมได้ใน [หน้าแรก](/) หรือกดปุ่ม **เปิดไฟล์ .md** ด้านบน เพื่ออ่านเอกสารของคุณเอง`;

const MODES = ["read", "split", "edit"] as const;
type ViewMode = (typeof MODES)[number];
type FontScale = "sm" | "md" | "lg";

const FONT_SCALE_OPTIONS: Array<{ value: FontScale; label: string; bodyClass: string }> = [
  { value: "sm", label: "เล็ก", bodyClass: "text-sm leading-relaxed" },
  { value: "md", label: "กลาง", bodyClass: "text-[15px] leading-7" },
  { value: "lg", label: "ใหญ่", bodyClass: "text-[17px] leading-8" },
];

const ALIGN_CLASS: Record<TableAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

function renderInlines(inlines: MarkdownInline[]): React.ReactNode {
  return inlines.map((node, idx) => {
    switch (node.type) {
      case "text":
        return <React.Fragment key={idx}>{node.value}</React.Fragment>;
      case "bold":
        return (
          <strong key={idx} className="font-semibold text-ink">
            {renderInlines(node.inlines)}
          </strong>
        );
      case "italic":
        return (
          <em key={idx} className="italic">
            {renderInlines(node.inlines)}
          </em>
        );
      case "strike":
        return (
          <del key={idx} className="line-through text-ink-muted">
            {renderInlines(node.inlines)}
          </del>
        );
      case "code":
        return (
          <code
            key={idx}
            className="rounded-md bg-well border border-border px-1.5 py-0.5 font-mono text-[0.9em] text-ink"
          >
            {node.value}
          </code>
        );
      case "link": {
        const external = /^https?:\/\//i.test(node.href);
        return (
          <a
            key={idx}
            href={node.href}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="text-accent underline underline-offset-2 hover:opacity-80"
          >
            {renderInlines(node.inlines)}
          </a>
        );
      }
    }
  });
}

function renderBlocks(blocks: MarkdownBlock[], bodyClass: string): React.ReactNode {
  return blocks.map((block, idx) => {
    switch (block.type) {
      case "heading": {
        const sizes: Record<number, string> = {
          1: "text-2xl font-semibold text-ink mt-6 mb-3 pb-2 border-b border-border first:mt-0 scroll-mt-20",
          2: "text-xl font-semibold text-ink mt-6 mb-2.5 pb-1.5 border-b border-border first:mt-0 scroll-mt-20",
          3: "text-base font-semibold text-ink mt-5 mb-2 first:mt-0 scroll-mt-20",
          4: "text-sm font-semibold text-ink mt-4 mb-1.5 first:mt-0 scroll-mt-20",
          5: "text-sm font-medium text-ink mt-4 mb-1 first:mt-0 scroll-mt-20",
          6: "text-xs font-semibold text-ink-secondary mt-4 mb-1 first:mt-0 scroll-mt-20",
        };
        const Tag = `h${block.level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
        return (
          <Tag key={idx} id={block.id} className={sizes[block.level]}>
            {renderInlines(block.inlines)}
          </Tag>
        );
      }
      case "paragraph":
        return (
          <p key={idx} className={`${bodyClass} text-ink mb-4 last:mb-0`}>
            {renderInlines(block.inlines)}
          </p>
        );
      case "hr":
        return <hr key={idx} className="my-6 border-border" />;
      case "blockquote":
        return (
          <blockquote
            key={idx}
            className="my-4 rounded-md border border-border bg-well px-4 py-3 text-ink-secondary"
          >
            {renderBlocks(block.blocks, bodyClass)}
          </blockquote>
        );
      case "code":
        return (
          <div key={idx} className="my-4 rounded-lg border border-border bg-well overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
              <span className="font-mono text-xs text-ink-muted">
                {block.lang || "text"}
              </span>
              <CopyButton text={block.content} label="คัดลอกโค้ด" variant="ghost" />
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink">
              <code>{block.content}</code>
            </pre>
          </div>
        );
      case "list": {
        if (block.ordered) {
          return (
            <ol key={idx} className={`list-decimal pl-6 mb-4 space-y-1.5 ${bodyClass} text-ink`}>
              {block.items.map((item, i) => (
                <li key={i}>{renderInlines(item.inlines)}</li>
              ))}
            </ol>
          );
        }
        const hasTasks = block.items.some((item) => item.checked !== null);
        if (hasTasks) {
          return (
            <ul key={idx} className={`mb-4 space-y-2 ${bodyClass} text-ink`}>
              {block.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  {item.checked !== null ? (
                    <input
                      type="checkbox"
                      checked={item.checked}
                      readOnly
                      aria-label={item.checked ? "เสร็จแล้ว" : "ยังไม่เสร็จ"}
                      className="mt-1.5 h-4 w-4 accent-accent shrink-0"
                    />
                  ) : (
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-ink-muted shrink-0" />
                  )}
                  <span className={item.checked ? "text-ink-muted line-through" : "text-ink"}>
                    {renderInlines(item.inlines)}
                  </span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <ul key={idx} className={`list-disc pl-6 mb-4 space-y-1.5 ${bodyClass} text-ink`}>
            {block.items.map((item, i) => (
              <li key={i}>{renderInlines(item.inlines)}</li>
            ))}
          </ul>
        );
      }
      case "table":
        return (
          <div key={idx} className="my-4 overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-well border-b border-border">
                  {block.headers.map((h, i) => (
                    <th
                      key={i}
                      className={`px-3 py-2 font-semibold text-ink ${ALIGN_CLASS[block.alignments[i] ?? "left"]}`}
                    >
                      {renderInlines(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {block.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`px-3 py-2 text-ink-secondary ${ALIGN_CLASS[block.alignments[ci] ?? "left"]}`}
                      >
                        {renderInlines(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

function countWords(text: string): number {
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

export function MarkdownReaderTool() {
  const [mode, setMode] = useQueryParam<ViewMode>("mode", "read", MODES);
  const [content, setContent] = useLocalStorage<string>("markdown-reader", SAMPLE_MD);
  const [fontScale, setFontScale] = useState<FontScale>("md");
  const [showToc, setShowToc] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const blocks = useMemo(() => parseMarkdown(content), [content]);
  const headings = useMemo(() => extractHeadings(blocks), [blocks]);
  const stats = useMemo(() => {
    const words = countWords(content);
    const minutes = Math.max(1, Math.ceil(words / 220));
    return { words, minutes };
  }, [content]);

  const activeScale = FONT_SCALE_OPTIONS.find((o) => o.value === fontScale) ?? FONT_SCALE_OPTIONS[1];

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
    const validExt = /\.(?:md|markdown|txt)$/i.test(file.name);
    const validMime =
      file.type === "" ||
      file.type === "text/markdown" ||
      file.type === "text/plain" ||
      file.type.startsWith("text/");
    if (!validExt && !validMime) {
      setFileError("รองรับเฉพาะไฟล์ .md, .markdown และ .txt");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFileError("ไฟล์มีขนาดเกิน 2 MB");
      return;
    }
    try {
      const text = await file.text();
      setContent(text);
      setFileName(file.name);
      if (mode === "edit") setMode("read");
    } catch {
      setFileError("อ่านไฟล์ไม่สำเร็จ");
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={handleDrop}
      className={`flex flex-col gap-6 rounded-lg transition-colors ${
        dragging ? "ring-2 ring-accent bg-well/40" : ""
      }`}
    >
      {/* Top Toolbar */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-border">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          className="border-b-0"
          options={[
            { value: "read", label: "อ่าน" },
            { value: "split", label: "แบ่งจอ" },
            { value: "edit", label: "แก้ไข" },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2 pb-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={buttonSecondaryClass}
          >
            <Upload className="w-3.5 h-3.5" /> เปิดไฟล์ .md
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            onChange={(e) => {
              void loadFile(e.target.files?.[0]);
              if (fileRef.current) fileRef.current.value = "";
            }}
            className="hidden"
          />
          <CopyButton text={content} label="คัดลอก MD" variant="default" />
          <button
            type="button"
            onClick={() => downloadText(content, fileName || "document.md", "text/markdown;charset=utf-8")}
            disabled={!content.trim()}
            className={buttonSecondaryClass}
          >
            <Download className="w-3.5 h-3.5" /> ดาวน์โหลด .md
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!content.trim()}
            className={buttonSecondaryClass}
          >
            <Printer className="w-3.5 h-3.5" /> พิมพ์ / PDF
          </button>
          {content && (
            <button
              type="button"
              onClick={() => {
                setContent("");
                setFileName(null);
              }}
              aria-label="ล้างข้อความ"
              className="rounded-md p-2 text-ink-muted hover:text-danger cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Reading Controls Bar */}
      {fileError && <p className="no-print text-xs text-danger">{fileError}</p>}

      {mode !== "edit" && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-ink-muted">
            {fileName && <span className="font-mono text-ink-secondary">{fileName}</span>}
            {content.trim() && (
              <span className="font-mono tabular-nums">
                {stats.words} คำ ประมาณ {stats.minutes} นาทีอ่าน
              </span>
            )}
            {headings.length >= 2 && (
              <button
                type="button"
                aria-expanded={showToc}
                onClick={() => setShowToc((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-ink-secondary hover:bg-well hover:text-ink cursor-pointer"
              >
                <List className="w-3.5 h-3.5" /> สารบัญ ({headings.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {FONT_SCALE_OPTIONS.map((opt) => {
              const active = fontScale === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFontScale(opt.value)}
                  className={`rounded-md border px-2 py-1 text-xs cursor-pointer ${
                    active
                      ? "border-accent bg-well text-ink font-medium"
                      : "border-transparent text-ink-muted hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Table of Contents */}
      {mode !== "edit" && showToc && headings.length >= 2 && (
        <nav
          aria-label="สารบัญ"
          className="no-print rounded-lg border border-border bg-well p-4 flex flex-col gap-1.5 text-xs"
        >
          <span className="font-semibold text-ink mb-1">สารบัญ</span>
          {headings.map((h) => (
            <a
              key={h.id}
              href={`#${h.id}`}
              style={{ paddingLeft: `${Math.max(0, h.level - 1) * 14}px` }}
              className="text-ink-secondary hover:text-ink transition-colors py-0.5 truncate"
            >
              {h.text}
            </a>
          ))}
        </nav>
      )}

      {/* Main Content Area */}
      <div className={mode === "split" ? "grid grid-cols-1 lg:grid-cols-2 gap-6 items-start" : ""}>
        {mode !== "read" && (
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="วางข้อความ Markdown หรือลากไฟล์ .md มาวางที่นี่..."
            aria-label="เนื้อหา Markdown"
            className="no-print min-h-[480px] w-full resize-y rounded-lg border border-border bg-surface p-4 font-mono text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
        )}

        {mode !== "edit" && (
          <article className="print-card rounded-lg border border-border bg-surface p-6 sm:p-8 min-h-[360px]">
            {blocks.length === 0 ? (
              <div className="py-16 text-center text-xs text-ink-muted">
                กด &ldquo;เปิดไฟล์ .md&rdquo; ลากไฟล์มาวาง หรือสลับไปที่แท็บ &ldquo;แก้ไข&rdquo; เพื่อวางข้อความ Markdown
              </div>
            ) : (
              renderBlocks(blocks, activeScale.bodyClass)
            )}
          </article>
        )}
      </div>
    </div>
  );
}
