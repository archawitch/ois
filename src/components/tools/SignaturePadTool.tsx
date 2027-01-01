"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Trash2, Undo2, Copy, Check, Upload, Bookmark } from "lucide-react";
import { downloadBlob } from "@/lib/storage";
import { useProfile } from "@/lib/profile";
import { copyBlobToClipboard, prepareSignatureFileToDataUrl } from "@/lib/clipboard-image";
import { Field, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

interface Stroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

const INK_PRESETS = [
  { label: "หมึกน้ำเงิน (แนะนำ)", value: "#1B47A8" },
  { label: "หมึกดำ", value: "#111214" },
];

export function SignaturePadTool() {
  const { savedSignature, setSavedSignature } = useProfile();
  const [color, setColor] = useState("#1B47A8");
  const [lineWidth, setLineWidth] = useState(3.2);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved">("idle");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const currentRef = useRef<Stroke | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const redraw = (list: Stroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of list) {
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0].x + 0.1, s.points[0].y + 0.1);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    redraw(strokes);
  }, [strokes]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = getPos(e);
    currentRef.current = { color, width: lineWidth * 2, points: [p] };
    redraw([...strokes, currentRef.current]);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentRef.current) return;
    currentRef.current.points.push(getPos(e));
    redraw([...strokes, currentRef.current]);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentRef.current) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const finished = currentRef.current;
    currentRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  };

  const renderTrimmed = async (transparent: boolean): Promise<{ blob: Blob; dataUrl: string } | null> => {
    const src = canvasRef.current;
    if (!src || strokes.length === 0) return null;
    const ctx = src.getContext("2d")!;
    const { width, height } = src;
    const data = ctx.getImageData(0, 0, width, height).data;

    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (minX > maxX || minY > maxY) return null;

    const pad = 24;
    const cw = Math.max(1, maxX - minX + pad * 2);
    const ch = Math.max(1, maxY - minY + pad * 2);
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const octx = out.getContext("2d")!;
    if (!transparent) {
      octx.fillStyle = "#FFFFFF";
      octx.fillRect(0, 0, cw, ch);
    }
    octx.drawImage(src, minX, minY, maxX - minX + 1, maxY - minY + 1, pad, pad, maxX - minX + 1, maxY - minY + 1);
    const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
    if (!blob) return null;
    return { blob, dataUrl: out.toDataURL("image/png") };
  };

  const exportTrimmed = async (transparent: boolean) => {
    const res = await renderTrimmed(transparent);
    if (res) {
      downloadBlob(res.blob, transparent ? "signature-transparent.png" : "signature-white.png");
    }
  };

  const handleCopyPng = async () => {
    const res = await renderTrimmed(true);
    if (!res) return;
    if (await copyBlobToClipboard(res.blob)) {
      setCopyStatus("copied");
    } else {
      setCopyStatus("error");
    }
    setTimeout(() => setCopyStatus("idle"), 1800);
  };

  const handleSaveToProfile = async () => {
    const res = await renderTrimmed(true);
    if (!res) return;
    setSavedSignature(res.dataUrl);
    setSaveStatus("saved");
    setTimeout(() => setSaveStatus("idle"), 1800);
  };

  const handleUploadProfileSignature = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await prepareSignatureFileToDataUrl(file);
      setSavedSignature(dataUrl);
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 1800);
    } catch {
      setUploadError("อ่านไฟล์รูปภาพไม่ได้");
    } finally {
      if (uploadRef.current) uploadRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className={`flex flex-wrap items-end justify-between gap-4`}>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-ink-secondary">สีปากกา</span>
            <div className="flex gap-2">
              {INK_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setColor(p.value)}
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs cursor-pointer ${
                    color === p.value
                      ? "border-ink bg-well text-ink font-medium"
                      : "border-border bg-surface hover:bg-well"
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.value }} />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <Field label={`ความหนาเส้น (${lineWidth.toFixed(1)})`}>
            <input
              type="range"
              min={1.5}
              max={6}
              step={0.3}
              value={lineWidth}
              onChange={(e) => setLineWidth(Number(e.target.value))}
              className="w-32 accent-ink cursor-pointer"
            />
          </Field>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            disabled={strokes.length === 0}
            className={buttonSecondaryClass}
          >
            <Undo2 className="w-3.5 h-3.5" /> ย้อนกลับ
          </button>
          <button
            type="button"
            onClick={() => setStrokes([])}
            disabled={strokes.length === 0}
            className={buttonSecondaryClass}
          >
            <Trash2 className="w-3.5 h-3.5" /> ล้างกระดาน
          </button>
        </div>
      </div>

      <div className="">
        <div
          className="relative rounded-lg border border-border-strong overflow-hidden"
          style={{
            backgroundImage:
              "linear-gradient(45deg, #f0f0f0 25%, transparent 25%), linear-gradient(-45deg, #f0f0f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f0f0f0 75%), linear-gradient(-45deg, transparent 75%, #f0f0f0 75%)",
            backgroundSize: "16px 16px",
            backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
            backgroundColor: "#ffffff",
          }}
        >
          <canvas
            ref={canvasRef}
            width={1200}
            height={420}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            className="w-full h-56 sm:h-64 block touch-none cursor-crosshair"
          />
          {strokes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-zinc-400">
              เซ็นลายเซ็นตรงนี้ด้วยเมาส์ ทัชแพด หรือนิ้ว
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap justify-between items-center gap-2">
          <button
            type="button"
            onClick={handleSaveToProfile}
            disabled={strokes.length === 0}
            className={buttonSecondaryClass}
          >
            {saveStatus === "saved" ? <Check className="w-3.5 h-3.5 text-positive" /> : <Bookmark className="w-3.5 h-3.5" />}
            {saveStatus === "saved" ? "บันทึกในโปรไฟล์แล้ว" : "บันทึกเข้าโปรไฟล์"}
          </button>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={handleCopyPng}
              disabled={strokes.length === 0}
              className={buttonSecondaryClass}
            >
              {copyStatus === "copied" ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
              {copyStatus === "copied" ? "คัดลอกแล้ว" : copyStatus === "error" ? "คัดลอกไม่ได้" : "คัดลอกรูป"}
            </button>
            <button
              type="button"
              onClick={() => void exportTrimmed(false)}
              disabled={strokes.length === 0}
              className={buttonSecondaryClass}
            >
              <Download className="w-3.5 h-3.5" /> PNG พื้นขาว
            </button>
            <button
              type="button"
              onClick={() => void exportTrimmed(true)}
              disabled={strokes.length === 0}
              className={buttonPrimaryClass}
            >
              <Download className="w-4 h-4" /> PNG โปร่งใส
            </button>
          </div>
        </div>
      </div>

      <section className="border-t border-border pt-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">ลายเซ็นในโปรไฟล์</h2>
            <p className="text-xs text-ink-muted">ใช้ร่วมกับเครื่องมือเซ็นสำเนาถูกต้องและเก็บไว้ในเบราว์เซอร์เครื่องนี้</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              className={buttonSecondaryClass}
            >
              <Upload className="w-3.5 h-3.5" /> อัปโหลดรูปเข้าโปรไฟล์
            </button>
            <input
              ref={uploadRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadProfileSignature(e.target.files?.[0])}
              className="hidden"
            />
            {savedSignature && (
              <button
                type="button"
                onClick={() => setSavedSignature(null)}
                className={`${buttonSecondaryClass} text-danger`}
              >
                <Trash2 className="w-3.5 h-3.5" /> ลบ
              </button>
            )}
          </div>
        </div>

        {uploadError && <p className="text-xs text-danger">{uploadError}</p>}

        {savedSignature ? (
          <div className="inline-flex self-start rounded-md border border-border bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={savedSignature} alt="ลายเซ็นในโปรไฟล์" className="h-16 w-auto object-contain" />
          </div>
        ) : (
          <p className="text-xs text-ink-muted">ยังไม่มีลายเซ็นในโปรไฟล์</p>
        )}
      </section>
    </div>
  );
}
