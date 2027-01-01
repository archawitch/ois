"use client";

import { useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import { ArrowUp, ArrowDown, Trash2, Upload, Download } from "lucide-react";
import { downloadBlob } from "@/lib/storage";
import { useQueryParam } from "@/lib/use-query-param";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, inputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

interface PdfEntry {
  id: string;
  name: string;
  bytes: ArrayBuffer;
  pageCount: number;
}

interface ImageEntry {
  id: string;
  name: string;
  file: File;
  url: string;
}

function parsePageRanges(spec: string, maxPages: number): number[] {
  const out: number[] = [];
  const parts = spec.split(",").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [aStr, bStr] = part.split("-");
      const a = Math.max(1, Math.min(maxPages, Number(aStr) || 1));
      const b = Math.max(1, Math.min(maxPages, Number(bStr) || maxPages));
      const step = a <= b ? 1 : -1;
      for (let p = a; step > 0 ? p <= b : p >= b; p += step) {
        out.push(p - 1);
      }
    } else {
      const n = Number(part);
      if (Number.isInteger(n) && n >= 1 && n <= maxPages) {
        out.push(n - 1);
      }
    }
  }
  return out;
}

const PDF_TABS = ["merge", "split", "images"] as const;

export function PdfToolsTool() {
  const [tab, setTab] = useQueryParam<"merge" | "split" | "images">("tab", "merge", PDF_TABS);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  // Merge state
  const [pdfs, setPdfs] = useState<PdfEntry[]>([]);

  // Split / Rotate state
  const [singlePdf, setSinglePdf] = useState<PdfEntry | null>(null);
  const [rangeText, setRangeText] = useState("");
  const [rotation, setRotation] = useState<"0" | "90" | "180" | "270">("0");

  // Images to PDF state
  const [images, setImages] = useState<ImageEntry[]>([]);
  const [pageSize, setPageSize] = useState<"a4" | "fit">("a4");

  const handleAddPdfs = async (files: FileList | null) => {
    if (!files) return;
    setStatus(null);
    const added: PdfEntry[] = [];
    for (const file of Array.from(files)) {
      try {
        const bytes = await file.arrayBuffer();
        const doc = await PDFDocument.load(bytes);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          bytes,
          pageCount: doc.getPageCount(),
        });
      } catch {
        setStatus(`อ่านไฟล์ "${file.name}" ไม่ได้ (อาจติดรหัสผ่านหรือไฟล์เสีย)`);
      }
    }
    setPdfs((prev) => [...prev, ...added]);
  };

  const movePdf = (idx: number, dir: -1 | 1) => {
    setPdfs((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleMerge = async () => {
    if (pdfs.length < 2) return;
    setBusy(true);
    setStatus(null);
    try {
      const merged = await PDFDocument.create();
      for (const entry of pdfs) {
        const src = await PDFDocument.load(entry.bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const outBytes = await merged.save();
      downloadBlob(new Blob([new Uint8Array(outBytes)], { type: "application/pdf" }), "merged.pdf");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "รวมไฟล์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSingle = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setStatus(null);
    try {
      const bytes = await file.arrayBuffer();
      const doc = await PDFDocument.load(bytes);
      const count = doc.getPageCount();
      setSinglePdf({ id: `${Date.now()}`, name: file.name, bytes, pageCount: count });
      setRangeText(`1-${count}`);
    } catch {
      setStatus(`อ่านไฟล์ "${file.name}" ไม่ได้`);
    }
  };

  const handleSplitRotate = async () => {
    if (!singlePdf) return;
    setBusy(true);
    setStatus(null);
    try {
      const src = await PDFDocument.load(singlePdf.bytes);
      const indices = parsePageRanges(rangeText, singlePdf.pageCount);
      if (indices.length === 0) {
        setStatus("กรุณาระบุช่วงหน้าที่ถูกต้อง เช่น 1-3, 5");
        return;
      }
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, indices);
      const deg = Number(rotation);
      copied.forEach((p) => {
        if (deg !== 0) {
          const cur = p.getRotation().angle;
          p.setRotation(degrees((cur + deg) % 360));
        }
        out.addPage(p);
      });
      const outBytes = await out.save();
      const outName = singlePdf.name.replace(/\.pdf$/i, "") + "-edited.pdf";
      downloadBlob(new Blob([new Uint8Array(outBytes)], { type: "application/pdf" }), outName);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "ดำเนินการไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const handleAddImages = (files: FileList | null) => {
    if (!files) return;
    const added = Array.from(files)
      .filter((f) => f.type === "image/jpeg" || f.type === "image/png")
      .map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        file,
        url: URL.createObjectURL(file),
      }));
    setImages((prev) => [...prev, ...added]);
  };

  const moveImg = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleImagesToPdf = async () => {
    if (images.length === 0) return;
    setBusy(true);
    setStatus(null);
    try {
      const doc = await PDFDocument.create();
      const A4_W = 595.28;
      const A4_H = 841.89;
      const MARGIN = 24;

      for (const entry of images) {
        const bytes = await entry.file.arrayBuffer();
        const embedded =
          entry.file.type === "image/png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);

        if (pageSize === "fit") {
          const page = doc.addPage([embedded.width, embedded.height]);
          page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
        } else {
          const isLandscape = embedded.width > embedded.height;
          const pw = isLandscape ? A4_H : A4_W;
          const ph = isLandscape ? A4_W : A4_H;
          const page = doc.addPage([pw, ph]);
          const maxW = pw - MARGIN * 2;
          const maxH = ph - MARGIN * 2;
          const scale = Math.min(maxW / embedded.width, maxH / embedded.height, 1);
          const w = embedded.width * scale;
          const h = embedded.height * scale;
          page.drawImage(embedded, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
        }
      }
      const outBytes = await doc.save();
      downloadBlob(new Blob([new Uint8Array(outBytes)], { type: "application/pdf" }), "images.pdf");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "แปลงไฟล์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl
        value={tab}
        onChange={(t) => {
          setTab(t);
          setStatus(null);
        }}
        options={[
          { value: "merge", label: "รวม PDF" },
          { value: "split", label: "แยก / หมุนหน้า" },
          { value: "images", label: "รูปภาพเป็น PDF" },
        ]}
      />

      {tab === "merge" && (
        <div className={`flex flex-col gap-4`}>
          <label className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-canvas px-4 py-8 text-center cursor-pointer hover:bg-well transition-colors">
            <Upload className="w-5 h-5 text-ink-muted" />
            <span className="text-xs font-medium text-ink">เลือกไฟล์ PDF เพื่อนำมารวม</span>
            <input
              type="file"
              accept="application/pdf"
              multiple
              onChange={(e) => handleAddPdfs(e.target.files)}
              className="hidden"
            />
          </label>

          {pdfs.length > 0 && (
            <div className="flex flex-col gap-2">
              {pdfs.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border bg-canvas px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-ink-muted mr-2">{idx + 1}.</span>
                    <span className="font-medium text-ink truncate">{p.name}</span>
                    <span className="ml-2 text-ink-muted tabular-nums">({p.pageCount} หน้า)</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => movePdf(idx, -1)} className="p-1 text-ink-muted hover:text-ink cursor-pointer" aria-label="เลื่อนขึ้น">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => movePdf(idx, 1)} className="p-1 text-ink-muted hover:text-ink cursor-pointer" aria-label="เลื่อนลง">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfs((prev) => prev.filter((x) => x.id !== p.id))}
                      className="p-1 text-ink-muted hover:text-danger cursor-pointer"
                      aria-label="ลบไฟล์"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-ink-secondary tabular-nums">
              {pdfs.length} ไฟล์ รวม {pdfs.reduce((a, b) => a + b.pageCount, 0)} หน้า
            </span>
            <button
              type="button"
              onClick={handleMerge}
              disabled={pdfs.length < 2 || busy}
              className={buttonPrimaryClass}
            >
              <Download className="w-4 h-4" /> {busy ? "กำลังรวมไฟล์..." : "รวม PDF และดาวน์โหลด"}
            </button>
          </div>
        </div>
      )}

      {tab === "split" && (
        <div className={`flex flex-col gap-4`}>
          <label className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-canvas px-4 py-8 text-center cursor-pointer hover:bg-well transition-colors">
            <Upload className="w-5 h-5 text-ink-muted" />
            <span className="text-xs font-medium text-ink">
              {singlePdf ? `${singlePdf.name} (${singlePdf.pageCount} หน้า)` : "เลือกไฟล์ PDF ที่ต้องการแยกหรือหมุน"}
            </span>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => handleLoadSingle(e.target.files)}
              className="hidden"
            />
          </label>

          {singlePdf && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="หน้าที่ต้องการเก็บ (เรียงใหม่ได้)" hint={`1–${singlePdf.pageCount}`}>
                <input
                  type="text"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  placeholder="เช่น 1-3, 5, 2"
                  className={inputClass}
                />
              </Field>
              <Field label="หมุนหน้าที่เลือก">
                <select
                  value={rotation}
                  onChange={(e) => setRotation(e.target.value as "0" | "90" | "180" | "270")}
                  className={inputClass}
                >
                  <option value="0">ไม่หมุน</option>
                  <option value="90">หมุนขวา 90°</option>
                  <option value="180">กลับหัว 180°</option>
                  <option value="270">หมุนซ้าย 90°</option>
                </select>
              </Field>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSplitRotate}
              disabled={!singlePdf || busy}
              className={buttonPrimaryClass}
            >
              <Download className="w-4 h-4" /> {busy ? "กำลังประมวลผล..." : "ดาวน์โหลด PDF ใหม่"}
            </button>
          </div>
        </div>
      )}

      {tab === "images" && (
        <div className={`flex flex-col gap-4`}>
          <label className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-canvas px-4 py-8 text-center cursor-pointer hover:bg-well transition-colors">
            <Upload className="w-5 h-5 text-ink-muted" />
            <span className="text-xs font-medium text-ink">เลือกไฟล์รูป JPG หรือ PNG</span>
            <input
              type="file"
              accept="image/jpeg,image/png"
              multiple
              onChange={(e) => handleAddImages(e.target.files)}
              className="hidden"
            />
          </label>

          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {images.map((img, idx) => (
                <div key={img.id} className="rounded-md border border-border bg-canvas p-2 flex flex-col gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.name} width={240} height={180} className="w-full aspect-[4/3] object-cover rounded-md bg-well" />
                  <div className="text-xs truncate text-ink">{idx + 1}. {img.name}</div>
                  <div className="flex justify-between">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => moveImg(idx, -1)} className={buttonSecondaryClass} aria-label="เลื่อนขึ้น">
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => moveImg(idx, 1)} className={buttonSecondaryClass} aria-label="เลื่อนลง">
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(img.url);
                        setImages((prev) => prev.filter((x) => x.id !== img.id));
                      }}
                      className="text-ink-muted hover:text-danger p-1 cursor-pointer"
                      aria-label="ลบรูป"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              value={pageSize}
              onChange={setPageSize}
              options={[
                { value: "a4", label: "ขนาด A4 (อัตโนมัติแนวตั้ง/นอน)" },
                { value: "fit", label: "พอดีขนาดรูป" },
              ]}
            />
            <button
              type="button"
              onClick={handleImagesToPdf}
              disabled={images.length === 0 || busy}
              className={buttonPrimaryClass}
            >
              <Download className="w-4 h-4" /> {busy ? "กำลังสร้าง PDF..." : "แปลงเป็น PDF"}
            </button>
          </div>
        </div>
      )}

      {status && <p className="text-xs font-medium text-ink">{status}</p>}
    </div>
  );
}
