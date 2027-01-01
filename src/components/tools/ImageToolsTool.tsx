"use client";

import { useState } from "react";
import { Upload, Download, Trash2, Copy, Check } from "lucide-react";
import { downloadBlob } from "@/lib/storage";
import { copyBlobToClipboard } from "@/lib/clipboard-image";
import { Field, inputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

interface ProcessedImage {
  id: string;
  name: string;
  origSize: number;
  outSize: number;
  width: number;
  height: number;
  blob: Blob;
  outName: string;
  previewUrl: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function compressOne(
  file: File,
  format: "image/jpeg" | "image/webp" | "image/png",
  quality: number,
  maxWidth: number
): Promise<ProcessedImage> {
  const bitmap = await createImageBitmap(file);
  let w = bitmap.width;
  let h = bitmap.height;
  if (maxWidth > 0 && w > maxWidth) {
    h = Math.round((h * maxWidth) / w);
    w = maxWidth;
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  if (format === "image/jpeg") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("แปลงรูปไม่สำเร็จ"))),
      format,
      format === "image/png" ? undefined : quality
    );
  });

  const ext = format === "image/jpeg" ? "jpg" : format === "image/webp" ? "webp" : "png";
  const outName = file.name.replace(/\.[^.]+$/, "") + `.${ext}`;
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    origSize: file.size,
    outSize: blob.size,
    width: w,
    height: h,
    blob,
    outName,
    previewUrl: URL.createObjectURL(blob),
  };
}

export function ImageToolsTool() {
  const [format, setFormat] = useState<"image/jpeg" | "image/webp" | "image/png">("image/jpeg");
  const [quality, setQuality] = useState(0.8);
  const [maxWidth, setMaxWidth] = useState("1280");
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<ProcessedImage[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFailId, setCopyFailId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSelect = (fileList: FileList | null) => {
    if (!fileList) return;
    setErrorMsg(null);
    setFiles((prev) => [...prev, ...Array.from(fileList).filter((f) => f.type.startsWith("image/"))]);
  };

  const handleProcess = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const mw = Number(maxWidth) || 0;
      const out: ProcessedImage[] = [];
      for (const f of files) {
        out.push(await compressOne(f, format, quality, mw));
      }
      results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
      setResults(out);
    } catch {
      setErrorMsg("อ่านไฟล์รูปภาพไม่ได้ รองรับ JPG, PNG และ WebP ที่ไม่เสียหาย");
    } finally {
      setBusy(false);
    }
  };

  const totalOrig = results.reduce((a, b) => a + b.origSize, 0);
  const totalOut = results.reduce((a, b) => a + b.outSize, 0);
  const savedPct = totalOrig > 0 ? ((totalOrig - totalOut) / totalOrig) * 100 : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className={`grid grid-cols-1 md:grid-cols-4 gap-4 items-end`}>
        <Field label="ไฟล์ปลายทาง">
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as "image/jpeg" | "image/webp" | "image/png")}
            className={inputClass}
          >
            <option value="image/jpeg">JPG (ขนาดเล็ก เหมาะกับเอกสาร)</option>
            <option value="image/webp">WebP (เล็กที่สุด)</option>
            <option value="image/png">PNG (คมชัด โปร่งใส)</option>
          </select>
        </Field>
        <Field label="ความกว้างสูงสุด">
          <select value={maxWidth} onChange={(e) => setMaxWidth(e.target.value)} className={inputClass}>
            <option value="0">ไม่ย่อขนาด</option>
            <option value="1920">1920 px</option>
            <option value="1280">1280 px</option>
            <option value="800">800 px</option>
          </select>
        </Field>
        <Field label={`คุณภาพ (${Math.round(quality * 100)}%)`}>
          <input
            type="range"
            min={0.3}
            max={1}
            step={0.05}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            disabled={format === "image/png"}
            className="w-full accent-ink cursor-pointer"
          />
        </Field>
        <button
          type="button"
          onClick={handleProcess}
          disabled={files.length === 0 || busy}
          className={buttonPrimaryClass}
        >
          {busy ? "กำลังบีบอัด..." : `ประมวลผล (${files.length} รูป)`}
        </button>
      </div>

      <label className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-surface px-4 py-8 text-center cursor-pointer hover:bg-well transition-colors">
        <Upload className="w-5 h-5 text-ink-muted" />
        <span className="text-xs font-medium text-ink">เลือกไฟล์รูปภาพ (JPG / PNG / WebP)</span>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleSelect(e.target.files)}
          className="hidden"
        />
      </label>

      {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}

      {files.length > 0 && results.length === 0 && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={() => setFiles([])} className={buttonSecondaryClass}>
            <Trash2 className="w-3.5 h-3.5" /> ล้างรายการ
          </button>
        </div>
      )}

      {results.length > 0 && (
        <div className={`flex flex-col gap-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-ink">
              รวมขนาด:{" "}
              <span className="font-mono text-ink-muted">{formatBytes(totalOrig)}</span> →{" "}
              <strong className="font-mono">{formatBytes(totalOut)}</strong>{" "}
              <span className={savedPct >= 0 ? "text-positive font-medium" : "text-warning"}>
                ({savedPct >= 0 ? `ลดลง ${savedPct.toFixed(1)}%` : `เพิ่มขึ้น ${Math.abs(savedPct).toFixed(1)}%`})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
                setResults([]);
                setFiles([]);
              }}
              className={buttonSecondaryClass}
            >
              ล้างทั้งหมด
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {results.map((r) => {
              const pct = ((r.origSize - r.outSize) / r.origSize) * 100;
              return (
                <div key={r.id} className="rounded-md border border-border bg-canvas p-2.5 flex flex-col gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.previewUrl} alt={r.outName} width={240} height={180} className="w-full aspect-[4/3] object-contain rounded-md bg-well" />
                  <div className="text-xs font-medium truncate text-ink">{r.outName}</div>
                  <div className="text-xs font-mono text-ink-secondary tabular-nums">
                    <div>{r.width}×{r.height} px</div>
                    <div>
                      {formatBytes(r.origSize)} → {formatBytes(r.outSize)}{" "}
                      <span className={pct >= 0 ? "text-positive" : "text-warning"}>
                        ({pct >= 0 ? `-${pct.toFixed(0)}%` : `+${Math.abs(pct).toFixed(0)}%`})
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (await copyBlobToClipboard(r.blob)) {
                          setCopiedId(r.id);
                          setTimeout(() => setCopiedId((prev) => (prev === r.id ? null : prev)), 1800);
                        } else {
                          setCopyFailId(r.id);
                          setTimeout(() => setCopyFailId((prev) => (prev === r.id ? null : prev)), 1800);
                        }
                      }}
                      className={`${buttonSecondaryClass} flex-1 text-xs`}
                    >
                      {copiedId === r.id ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === r.id ? "คัดลอกแล้ว" : copyFailId === r.id ? "คัดลอกไม่ได้" : "คัดลอก"}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadBlob(r.blob, r.outName)}
                      className={`${buttonSecondaryClass} flex-1 text-xs`}
                    >
                      <Download className="w-3.5 h-3.5" /> ดาวน์โหลด
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
