"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PDFDocument } from "pdf-lib";
import { Upload, Download, Undo2, Trash2, Copy, Check } from "lucide-react";
import { formatThaiDate } from "@/lib/thai-holidays";
import { downloadBlob } from "@/lib/storage";
import { useProfile } from "@/lib/profile";
import { copyCanvasToClipboard, prepareSignatureFileToDataUrl } from "@/lib/clipboard-image";
import { Field, inputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

interface RedactBox {
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
}

const PURPOSE_PRESETS = [
  "ใช้สำหรับสมัครงานเท่านั้น",
  "ใช้สำหรับเปิดบัญชีธนาคารเท่านั้น",
  "ใช้สำหรับยื่นภาษีเท่านั้น",
  "สำเนาถูกต้อง",
];

const INK_COLORS = [
  { label: "น้ำเงิน (แนะนำ)", value: "#1B47A8" },
  { label: "แดง", value: "#B91C1C" },
  { label: "ดำ", value: "#18181B" },
  { label: "เทา", value: "#52525B" },
];

export function WatermarkTool() {
  const { savedSignature, setSavedSignature } = useProfile();
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [sigImgEl, setSigImgEl] = useState<HTMLImageElement | null>(null);
  const [includeSignature, setIncludeSignature] = useState(false);
  const [purpose, setPurpose] = useState(PURPOSE_PRESETS[0]);
  const [signerName, setSignerName] = useState("");
  const [includeDate, setIncludeDate] = useState(true);
  const [color, setColor] = useState("#1B47A8");
  const [opacity, setOpacity] = useState(0.82);
  const [fontScale, setFontScale] = useState(1);
  const [angle, setAngle] = useState(-24);
  const [crossLines, setCrossLines] = useState(true);
  const [tiled, setTiled] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [sigError, setSigError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const [redactMode, setRedactMode] = useState(false);
  const [redactStyle, setRedactStyle] = useState<"black" | "blur">("black");
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCur, setDragCur] = useState<{ x: number; y: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sigUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!savedSignature) {
      setSigImgEl(null);
      setIncludeSignature(false);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setSigImgEl(img);
    };
    img.src = savedSignature;
    return () => {
      cancelled = true;
    };
  }, [savedSignature]);

  const loadImageFile = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setBoxes([]);
    };
    img.src = url;
  };

  const renderCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !imgEl) return;
    await document.fonts.ready;

    const w = imgEl.naturalWidth;
    const h = imgEl.naturalHeight;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(imgEl, 0, 0, w, h);

    // Draw redact boxes
    const allBoxes = [...boxes];
    if (dragStart && dragCur) {
      allBoxes.push({
        x: Math.min(dragStart.x, dragCur.x),
        y: Math.min(dragStart.y, dragCur.y),
        w: Math.abs(dragCur.x - dragStart.x),
        h: Math.abs(dragCur.y - dragStart.y),
      });
    }

    for (const b of allBoxes) {
      const bx = b.x * w;
      const by = b.y * h;
      const bw = b.w * w;
      const bh = b.h * h;
      if (bw < 2 || bh < 2) continue;
      if (redactStyle === "black") {
        ctx.fillStyle = "#111214";
        ctx.fillRect(bx, by, bw, bh);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.clip();
        ctx.filter = `blur(${Math.max(8, Math.round(Math.min(w, h) * 0.02))}px)`;
        ctx.drawImage(imgEl, 0, 0, w, h);
        ctx.restore();
      }
    }

    // Prepare text lines & optional profile signature dimensions
    const fontFamily = getComputedStyle(document.body).fontFamily || "sans-serif";
    const baseFontSize = Math.max(18, Math.round(Math.min(w, h) * 0.042 * fontScale));
    const mainLine = purpose.trim();
    const metaLines: string[] = [];
    if (signerName.trim()) metaLines.push(`(${signerName.trim()})`);
    if (includeDate) metaLines.push(formatThaiDate(new Date(), "short"));

    const drawSig = includeSignature && sigImgEl !== null;
    const sigDrawW = drawSig ? Math.min(w * 0.34, Math.max(100, baseFontSize * 6.5)) : 0;
    const sigDrawH = drawSig && sigImgEl
      ? Math.max(24, (sigImgEl.naturalHeight / Math.max(1, sigImgEl.naturalWidth)) * sigDrawW)
      : 0;
    const lineStep = baseFontSize * 1.1;
    const metaStep = Math.round(baseFontSize * 0.72) * 1.35;
    const totalBlockH =
      (mainLine ? lineStep : 0) +
      (drawSig ? sigDrawH + baseFontSize * 0.3 : 0) +
      metaLines.length * metaStep;

    const drawCertifiedBlock = () => {
      let curY = -totalBlockH / 2;
      if (mainLine) {
        ctx.font = `600 ${baseFontSize}px ${fontFamily}`;
        ctx.fillText(mainLine, 0, curY + lineStep / 2);
        curY += lineStep;
      }
      if (drawSig && sigImgEl) {
        curY += baseFontSize * 0.15;
        ctx.drawImage(sigImgEl, -sigDrawW / 2, curY, sigDrawW, sigDrawH);
        curY += sigDrawH + baseFontSize * 0.15;
      }
      metaLines.forEach((line) => {
        ctx.font = `500 ${Math.round(baseFontSize * 0.72)}px ${fontFamily}`;
        ctx.fillText(line, 0, curY + metaStep / 2);
        curY += metaStep;
      });
    };

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Classic Thai official double diagonal crossing lines
    if (crossLines) {
      const lineWidth = Math.max(2, Math.round(baseFontSize * 0.09));
      ctx.lineWidth = lineWidth;
      const gap = Math.max(baseFontSize * 3.8, totalBlockH + baseFontSize * 1.1);
      ctx.translate(w / 2, h / 2);
      ctx.rotate((angle * Math.PI) / 180);
      const diag = Math.hypot(w, h);
      ctx.beginPath();
      ctx.moveTo(-diag, -gap / 2);
      ctx.lineTo(diag, -gap / 2);
      ctx.moveTo(-diag, gap / 2);
      ctx.lineTo(diag, gap / 2);
      ctx.stroke();

      if (!tiled) {
        drawCertifiedBlock();
      }
      ctx.restore();
    } else if (!tiled) {
      ctx.translate(w / 2, h / 2);
      ctx.rotate((angle * Math.PI) / 180);
      drawCertifiedBlock();
      ctx.restore();
    }

    if (tiled) {
      ctx.save();
      ctx.globalAlpha = opacity * 0.65;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 ${Math.round(baseFontSize * 0.8)}px ${fontFamily}`;
      const stepX = Math.max(240, Math.round(w * 0.45));
      const stepY = Math.max(160, Math.round(h * 0.28));
      ctx.translate(w / 2, h / 2);
      ctx.rotate((angle * Math.PI) / 180);
      for (let y = -h; y <= h; y += stepY) {
        for (let x = -w; x <= w; x += stepX) {
          ctx.fillText(mainLine || "สำเนาถูกต้อง", x, y);
        }
      }
      ctx.restore();
    }
  }, [imgEl, sigImgEl, includeSignature, purpose, signerName, includeDate, color, opacity, fontScale, angle, crossLines, tiled, boxes, dragStart, dragCur, redactStyle]);

  useEffect(() => {
    void renderCanvas();
  }, [renderCanvas]);

  const getNormPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!redactMode || !imgEl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getNormPos(e);
    setDragStart(pos);
    setDragCur(pos);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!redactMode || !dragStart) return;
    setDragCur(getNormPos(e));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!redactMode || !dragStart || !dragCur) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const box: RedactBox = {
      x: Math.min(dragStart.x, dragCur.x),
      y: Math.min(dragStart.y, dragCur.y),
      w: Math.abs(dragCur.x - dragStart.x),
      h: Math.abs(dragCur.y - dragStart.y),
    };
    if (box.w > 0.01 && box.h > 0.01) {
      setBoxes((prev) => [...prev, box]);
    }
    setDragStart(null);
    setDragCur(null);
  };

  const handleDownload = (type: "image/png" | "image/jpeg") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ext = type === "image/png" ? "png" : "jpg";
    const a = document.createElement("a");
    a.href = canvas.toDataURL(type, 0.92);
    a.download = `certified-copy.${ext}`;
    a.click();
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (await copyCanvasToClipboard(canvas)) {
      setCopyStatus("copied");
    } else {
      setCopyStatus("error");
    }
    setTimeout(() => setCopyStatus("idle"), 1800);
  };

  const handleDownloadPdf = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setPdfBusy(true);
    try {
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );
      if (!pngBlob) return;
      const bytes = await pngBlob.arrayBuffer();
      const doc = await PDFDocument.create();
      const embedded = await doc.embedPng(bytes);
      const A4_W = 595.28;
      const A4_H = 841.89;
      const MARGIN = 24;
      const isLandscape = embedded.width > embedded.height;
      const pw = isLandscape ? A4_H : A4_W;
      const ph = isLandscape ? A4_W : A4_H;
      const page = doc.addPage([pw, ph]);
      const scale = Math.min((pw - MARGIN * 2) / embedded.width, (ph - MARGIN * 2) / embedded.height, 1);
      const dw = embedded.width * scale;
      const dh = embedded.height * scale;
      page.drawImage(embedded, {
        x: (pw - dw) / 2,
        y: (ph - dh) / 2,
        width: dw,
        height: dh,
      });
      const outBytes = await doc.save();
      downloadBlob(
        new Blob([new Uint8Array(outBytes)], { type: "application/pdf" }),
        "certified-copy.pdf"
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const handleUploadSignature = async (file: File | undefined) => {
    if (!file) return;
    setSigError(null);
    try {
      const dataUrl = await prepareSignatureFileToDataUrl(file);
      setSavedSignature(dataUrl);
      setIncludeSignature(true);
    } catch {
      setSigError("อ่านไฟล์รูปภาพไม่ได้");
    } finally {
      if (sigUploadRef.current) sigUploadRef.current.value = "";
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className={`lg:col-span-4 flex flex-col gap-4`}>
        <label className="flex items-center justify-center gap-2 rounded-md border border-dashed border-border-strong bg-canvas px-3 py-3 text-xs font-medium text-ink hover:bg-well cursor-pointer">
          <Upload className="w-4 h-4 text-ink-muted" />
          <span>{imgEl ? "เปลี่ยนรูปเอกสาร" : "อัปโหลดรูปบัตร/เอกสาร"}</span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => loadImageFile(e.target.files?.[0])}
            className="hidden"
          />
        </label>

        <Field label="ข้อความวัตถุประสงค์">
          <input
            type="text"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className={inputClass}
          />
          <div className="flex flex-wrap gap-1 pt-0.5">
            {PURPOSE_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPurpose(p)}
                className="rounded-md border border-border px-2 py-0.5 text-xs text-ink-secondary hover:bg-well cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        </Field>

        <Field label="ชื่อกำกับใต้คำรับรอง (ไม่บังคับ)">
          <input
            type="text"
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            placeholder="เช่น นายสมชาย ใจดี"
            className={inputClass}
          />
        </Field>

        <div className="flex flex-wrap gap-3 text-xs text-ink">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={includeDate} onChange={(e) => setIncludeDate(e.target.checked)} className="accent-ink" />
            ใส่วันที่ (พ.ศ.)
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={crossLines} onChange={(e) => setCrossLines(e.target.checked)} className="accent-ink" />
            เส้นขีดคร่อมคู่
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={tiled} onChange={(e) => setTiled(e.target.checked)} className="accent-ink" />
            วางลายน้ำซ้ำทั่วภาพ
          </label>
        </div>

        <div className="flex flex-col gap-2 pt-2 border-t border-border">
          {savedSignature ? (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={includeSignature}
                onChange={(e) => setIncludeSignature(e.target.checked)}
                className="accent-ink"
              />
              วางลายเซ็นจากโปรไฟล์
            </label>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => sigUploadRef.current?.click()}
                className="rounded-md border border-border px-2.5 py-1 text-ink-secondary hover:bg-well hover:text-ink cursor-pointer"
              >
                อัปโหลดลายเซ็นเข้าโปรไฟล์
              </button>
              <Link href="/tools/signature" className="text-ink-muted hover:text-ink underline underline-offset-2">
                วาดลายเซ็น
              </Link>
              <input
                ref={sigUploadRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadSignature(e.target.files?.[0])}
                className="hidden"
              />
            </div>
          )}
          {sigError && <p className="text-xs text-danger">{sigError}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-ink-secondary">สีหมึก</span>
          <div className="flex flex-wrap gap-2">
            {INK_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setColor(c.value)}
                className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 text-xs cursor-pointer ${
                  color === c.value ? "border-ink bg-well text-ink font-medium" : "border-border hover:bg-well"
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: c.value }} />
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Field label={`ขนาด ${fontScale.toFixed(1)}x`}>
            <input type="range" min={0.6} max={2} step={0.1} value={fontScale} onChange={(e) => setFontScale(Number(e.target.value))} className="accent-ink" />
          </Field>
          <Field label={`ความชัด ${Math.round(opacity * 100)}%`}>
            <input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="accent-ink" />
          </Field>
          <Field label={`มุม ${angle}°`}>
            <input type="range" min={-45} max={45} step={1} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="accent-ink" />
          </Field>
        </div>

        {/* Redact controls */}
        <div className="pt-3 border-t border-border flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={redactMode}
                onChange={(e) => setRedactMode(e.target.checked)}
                className="accent-ink"
              />
              โหมดลากปิดทับข้อมูลสำคัญ
            </label>
            <select
              value={redactStyle}
              onChange={(e) => setRedactStyle(e.target.value as "black" | "blur")}
              aria-label="รูปแบบการปิดทับ"
              className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-xs"
            >
              <option value="black">แถบดำทึบ</option>
              <option value="blur">เบลอ</option>
            </select>
          </div>
          {boxes.length > 0 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBoxes((prev) => prev.slice(0, -1))}
                className={buttonSecondaryClass}
              >
                <Undo2 className="w-3 h-3" /> ย้อนกลับ ({boxes.length})
              </button>
              <button type="button" onClick={() => setBoxes([])} className={buttonSecondaryClass}>
                <Trash2 className="w-3 h-3" /> ล้างกรอบ
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={`lg:col-span-8 flex flex-col gap-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-ink-secondary">
            {redactMode ? "คลิกลากบนภาพเพื่อปิดทับข้อมูล" : "ตัวอย่างเอกสาร"}
          </span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void handleCopyImage()} disabled={!imgEl} className={buttonSecondaryClass}>
              {copyStatus === "copied" ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
              {copyStatus === "copied" ? "คัดลอกแล้ว" : copyStatus === "error" ? "คัดลอกไม่ได้" : "คัดลอกรูป"}
            </button>
            <button type="button" onClick={() => handleDownload("image/jpeg")} disabled={!imgEl} className={buttonSecondaryClass}>
              <Download className="w-3.5 h-3.5" /> JPG
            </button>
            <button type="button" onClick={() => void handleDownloadPdf()} disabled={!imgEl || pdfBusy} className={buttonSecondaryClass}>
              <Download className="w-3.5 h-3.5" /> {pdfBusy ? "กำลังสร้าง..." : "PDF"}
            </button>
            <button type="button" onClick={() => handleDownload("image/png")} disabled={!imgEl} className={buttonPrimaryClass}>
              <Download className="w-4 h-4" /> ดาวน์โหลด PNG
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-canvas min-h-[320px] flex items-center justify-center p-3 overflow-auto">
          {!imgEl ? (
            <div className="text-center text-xs text-ink-muted py-12">
              เลือกรูปสำเนาบัตรประชาชน สมุดบัญชี หรือเอกสารที่ต้องการเซ็นกำกับด้านซ้าย
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              className={`max-w-full h-auto rounded-md border border-border bg-white touch-none ${
                redactMode ? "cursor-crosshair" : ""
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
