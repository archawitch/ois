"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, Copy, Check } from "lucide-react";
import { generatePromptPayPayload, normalizePromptPayTarget } from "@/lib/promptpay";
import { downloadText } from "@/lib/storage";
import { copyCanvasToClipboard } from "@/lib/clipboard-image";
import { useQueryParam } from "@/lib/use-query-param";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, inputClass, numberInputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

const QR_TABS = ["text", "wifi", "promptpay"] as const;

export function QrToolsTool() {
  const [tab, setTab] = useQueryParam<"text" | "wifi" | "promptpay">("tab", "text", QR_TABS);
  const [textVal, setTextVal] = useState("https://example.com");

  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [encryption, setEncryption] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [hiddenWifi, setHiddenWifi] = useState(false);

  const [ppTarget, setPpTarget] = useState("");
  const [ppAmount, setPpAmount] = useState("");

  const [fgColor, setFgColor] = useState("#18181B");
  const [svgData, setSvgData] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const payload = useMemo(() => {
    if (tab === "text") return textVal.trim();
    if (tab === "wifi") {
      if (!ssid.trim()) return "";
      const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
      return `WIFI:T:${encryption};S:${esc(ssid)};P:${encryption === "nopass" ? "" : esc(password)};H:${hiddenWifi ? "true" : "false"};;`;
    }
    const check = normalizePromptPayTarget(ppTarget);
    if (check.type === "invalid") return "";
    const amt = ppAmount.trim() ? Number(ppAmount) : undefined;
    try {
      return generatePromptPayPayload(ppTarget, amt && amt > 0 ? amt : undefined);
    } catch {
      return "";
    }
  }, [tab, textVal, ssid, password, encryption, hiddenWifi, ppTarget, ppAmount]);

  useEffect(() => {
    if (!payload) {
      setSvgData("");
      setErrorMsg(
        tab === "promptpay" && ppTarget.trim()
          ? "กรุณากรอกเบอร์มือถือ 10 หลัก, เลขบัตร 13 หลัก หรือ e-Wallet 15 หลัก"
          : null
      );
      return;
    }
    setErrorMsg(null);
    QRCode.toString(
      payload,
      { type: "svg", margin: 2, width: 280, color: { dark: fgColor, light: "#FFFFFF" } },
      (err, svg) => {
        if (!err) setSvgData(svg);
      }
    );
    if (canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        payload,
        { width: 512, margin: 2, color: { dark: fgColor, light: "#FFFFFF" } },
        () => {}
      );
    }
  }, [payload, fgColor, tab, ppTarget]);

  const downloadPng = () => {
    if (!canvasRef.current || !payload) return;
    const a = document.createElement("a");
    a.href = canvasRef.current.toDataURL("image/png");
    a.download = `qrcode-${tab}.png`;
    a.click();
  };

  const handleCopyPng = async () => {
    if (!canvasRef.current || !payload) return;
    if (await copyCanvasToClipboard(canvasRef.current)) {
      setCopyStatus("copied");
    } else {
      setCopyStatus("error");
    }
    setTimeout(() => setCopyStatus("idle"), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className={`lg:col-span-6 flex flex-col gap-4`}>
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "text", label: "ลิงก์ / ข้อความ" },
            { value: "wifi", label: "Wi-Fi ออฟฟิศ" },
            { value: "promptpay", label: "PromptPay" },
          ]}
        />

        {tab === "text" && (
          <Field label="URL หรือข้อความ">
            <textarea
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              placeholder="วางลิงก์หรือข้อความ..."
              className={`${inputClass} min-h-[120px] font-mono text-xs`}
            />
          </Field>
        )}

        {tab === "wifi" && (
          <div className="flex flex-col gap-3">
            <Field label="ชื่อ Wi-Fi (SSID)">
              <input type="text" value={ssid} onChange={(e) => setSsid(e.target.value)} className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="รหัสผ่าน">
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={encryption === "nopass"}
                  className={inputClass}
                />
              </Field>
              <Field label="ความปลอดภัย">
                <select
                  value={encryption}
                  onChange={(e) => setEncryption(e.target.value as "WPA" | "WEP" | "nopass")}
                  className={inputClass}
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">ไม่มีรหัส</option>
                </select>
              </Field>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={hiddenWifi}
                onChange={(e) => setHiddenWifi(e.target.checked)}
                className="accent-ink"
              />
              เครือข่ายที่ซ่อนชื่อ (Hidden SSID)
            </label>
          </div>
        )}

        {tab === "promptpay" && (
          <div className="flex flex-col gap-3">
            <Field label="เบอร์มือถือ 10 หลัก / เลขบัตรประชาชน 13 หลัก / e-Wallet 15 หลัก">
              <input
                type="text"
                value={ppTarget}
                onChange={(e) => setPpTarget(e.target.value)}
                placeholder="เช่น 081-234-5678"
                className={numberInputClass}
              />
            </Field>
            <Field label="จำนวนเงิน (ไม่บังคับ — เว้นว่างให้ผู้โอนกรอกเอง)">
              <input
                type="number"
                min={0}
                step="any"
                value={ppAmount}
                onChange={(e) => setPpAmount(e.target.value)}
                placeholder="0.00"
                className={numberInputClass}
              />
            </Field>
          </div>
        )}

        <div className="flex items-center gap-3 pt-2 border-t border-border">
          <span className="text-xs text-ink-secondary">สี QR:</span>
          {["#18181B", "#1B47A8", "#15803D"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFgColor(c)}
              aria-label={`เลือกสี ${c}`}
              className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                fgColor === c ? "border-ink scale-110" : "border-border"
              }`}
              style={{ background: c }}
            />
          ))}
        </div>

        {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}
      </div>

      <div className={`lg:col-span-6 flex flex-col items-center gap-4`}>
        <div className="w-[280px] h-[280px] rounded-lg border border-border bg-white p-4 flex items-center justify-center">
          {svgData ? (
            <div dangerouslySetInnerHTML={{ __html: svgData }} />
          ) : (
            <span className="text-xs text-zinc-400">กรอกข้อมูลเพื่อสร้าง QR</span>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void handleCopyPng()} disabled={!payload} className={buttonSecondaryClass}>
            {copyStatus === "copied" ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
            {copyStatus === "copied" ? "คัดลอกแล้ว" : copyStatus === "error" ? "คัดลอกไม่ได้" : "คัดลอกรูป"}
          </button>
          <button type="button" onClick={downloadPng} disabled={!payload} className={buttonPrimaryClass}>
            <Download className="w-4 h-4" /> ดาวน์โหลด PNG
          </button>
          <button
            type="button"
            onClick={() => downloadText(svgData, `qrcode-${tab}.svg`, "image/svg+xml")}
            disabled={!svgData}
            className={buttonSecondaryClass}
          >
            <Download className="w-3.5 h-3.5" /> ดาวน์โหลด SVG
          </button>
        </div>
      </div>
    </div>
  );
}
