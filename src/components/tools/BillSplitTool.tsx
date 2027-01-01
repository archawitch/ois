"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { useQueryParam } from "@/lib/use-query-param";
import { Plus, Trash2, Copy, Check } from "lucide-react";
import { generatePromptPayPayload, normalizePromptPayTarget } from "@/lib/promptpay";
import { formatBaht } from "@/lib/thai-baht";
import { copyCanvasToClipboard } from "@/lib/clipboard-image";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, wellClass, sectionClass, inputClass, numberInputClass, buttonSecondaryClass } from "../ui/Field";

interface BillItem {
  id: string;
  name: string;
  price: number;
  sharedBy: string[];
}

function roundUpTo(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.ceil(value / step) * step;
}

export function BillSplitTool() {
  const [mode, setMode] = useQueryParam<"equal" | "itemized">("mode", "equal", ["equal", "itemized"] as const);
  const [subtotal, setSubtotal] = useState("1200");
  const [headcount, setHeadcount] = useState("4");
  const [scPct, setScPct] = useState("10");
  const [includeVat, setIncludeVat] = useState(true);
  const [delivery, setDelivery] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [roundStep, setRoundStep] = useState("0");
  const [promptPay, setPromptPay] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<string>("__total__");
  const [qrSvg, setQrSvg] = useState<string>("");
  const [qrCopyStatus, setQrCopyStatus] = useState<"idle" | "copied" | "error">("idle");

  // Itemized state
  const [people, setPeople] = useState<string[]>(["เอก", "มิ้นท์", "บอส"]);
  const [newPerson, setNewPerson] = useState("");
  const [items, setItems] = useState<BillItem[]>([
    { id: "1", name: "ชาบูเซ็ตใหญ่", price: 899, sharedBy: ["เอก", "มิ้นท์", "บอส"] },
    { id: "2", name: "เครื่องดื่ม", price: 180, sharedBy: ["เอก", "บอส"] },
  ]);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");

  const addPerson = () => {
    const name = newPerson.trim();
    if (!name || people.includes(name)) return;
    setPeople((prev) => [...prev, name]);
    setNewPerson("");
  };

  const removePerson = (name: string) => {
    setPeople((prev) => prev.filter((p) => p !== name));
    setItems((prev) => prev.map((it) => ({ ...it, sharedBy: it.sharedBy.filter((s) => s !== name) })));
  };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(itemPrice) || 0;
    if (!itemName.trim() || p <= 0) return;
    setItems((prev) => [
      ...prev,
      { id: `${Date.now()}`, name: itemName.trim(), price: p, sharedBy: [...people] },
    ]);
    setItemName("");
    setItemPrice("");
  };

  const toggleShare = (itemId: string, person: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const exists = it.sharedBy.includes(person);
        return {
          ...it,
          sharedBy: exists ? it.sharedBy.filter((s) => s !== person) : [...it.sharedBy, person],
        };
      })
    );
  };

  const computed = useMemo(() => {
    const scRate = Math.max(0, Number(scPct) || 0) / 100;
    const vatRate = includeVat ? 0.07 : 0;
    const deliv = Math.max(0, Number(delivery) || 0);
    const disc = Math.max(0, Number(discount) || 0);
    const rStep = Number(roundStep) || 0;

    const calcTotal = (sub: number) => {
      const afterDisc = Math.max(0, sub - disc);
      const sc = afterDisc * scRate;
      const vat = (afterDisc + sc) * vatRate;
      return { afterDisc, sc, vat, total: afterDisc + sc + vat + deliv };
    };

    if (mode === "equal") {
      const sub = Math.max(0, Number(subtotal) || 0);
      const n = Math.max(1, Math.floor(Number(headcount) || 1));
      const t = calcTotal(sub);
      const rawEach = t.total / n;
      const each = rStep > 0 ? roundUpTo(rawEach, rStep) : rawEach;
      return {
        subtotal: sub,
        ...t,
        shares: Array.from({ length: n }, (_, i) => ({ name: `คนที่ ${i + 1}`, amount: each })),
        perPersonEqual: each,
      };
    }

    const sub = items.reduce((a, b) => a + b.price, 0);
    const t = calcTotal(sub);
    const baseByPerson = new Map<string, number>();
    people.forEach((p) => baseByPerson.set(p, 0));

    for (const it of items) {
      if (it.sharedBy.length === 0) continue;
      const each = it.price / it.sharedBy.length;
      for (const p of it.sharedBy) {
        baseByPerson.set(p, (baseByPerson.get(p) ?? 0) + each);
      }
    }

    const factor = sub > 0 ? (t.total - deliv) / sub : 1;
    const delivEach = people.length > 0 ? deliv / people.length : 0;
    const shares = people.map((name) => {
      const raw = (baseByPerson.get(name) ?? 0) * factor + delivEach;
      return { name, amount: rStep > 0 ? roundUpTo(raw, rStep) : raw };
    });

    return {
      subtotal: sub,
      ...t,
      shares,
      perPersonEqual: 0,
    };
  }, [mode, subtotal, headcount, scPct, includeVat, delivery, discount, roundStep, items, people]);

  const qrAmount = useMemo(() => {
    if (selectedPerson === "__total__") return computed.total;
    const found = computed.shares.find((s) => s.name === selectedPerson);
    return found ? found.amount : computed.total;
  }, [selectedPerson, computed]);

  const ppCheck = normalizePromptPayTarget(promptPay);

  useEffect(() => {
    let cancelled = false;
    if (ppCheck.type === "invalid") {
      setQrSvg("");
      return;
    }
    try {
      const payload = generatePromptPayPayload(promptPay, qrAmount > 0 ? qrAmount : undefined);
      QRCode.toString(payload, { type: "svg", margin: 1, width: 200 }, (err, svg) => {
        if (!cancelled && !err) setQrSvg(svg);
      });
    } catch {
      setQrSvg("");
    }
    return () => {
      cancelled = true;
    };
  }, [promptPay, qrAmount, ppCheck.type]);

  const handleCopyQr = async () => {
    if (ppCheck.type === "invalid") return;
    try {
      const payload = generatePromptPayPayload(promptPay, qrAmount > 0 ? qrAmount : undefined);
      const canvas = document.createElement("canvas");
      await new Promise<void>((resolve, reject) => {
        QRCode.toCanvas(canvas, payload, { width: 512, margin: 2 }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      if (await copyCanvasToClipboard(canvas)) {
        setQrCopyStatus("copied");
      } else {
        setQrCopyStatus("error");
      }
      setTimeout(() => setQrCopyStatus("idle"), 1800);
    } catch {
      setQrCopyStatus("error");
      setTimeout(() => setQrCopyStatus("idle"), 1800);
    }
  };

  const lineSummary = useMemo(() => {
    const lines = [
      "สรุปค่าใช้จ่ายหารบิล",
      `ยอดรวมทั้งหมด: ${formatBaht(computed.total)} บาท (รวม SC ${scPct}%${includeVat ? " + VAT 7%" : ""})`,
      "──────────────────",
      ...(mode === "equal"
        ? [`หาร ${headcount} คน ตกคนละ: ${formatBaht(computed.perPersonEqual)} บาท`]
        : computed.shares.map((s) => `• ${s.name}: ${formatBaht(s.amount)} บาท`)),
      ...(ppCheck.type !== "invalid" ? ["──────────────────", `PromptPay: ${promptPay.trim()}`] : []),
    ];
    return lines.join("\n");
  }, [computed, scPct, includeVat, mode, headcount, ppCheck.type, promptPay]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div>
          <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-ink">รายละเอียดบิล</h2>
            <SegmentedControl
              value={mode}
              onChange={setMode}
              options={[
                { value: "equal", label: "หารเท่ากัน" },
                { value: "itemized", label: "หารตามรายการ" },
              ]}
            />
          </div>

          {mode === "equal" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <Field label="ยอดอาหาร/สินค้าก่อน SC/VAT (บาท)" htmlFor="bs-sub">
                <input
                  id="bs-sub"
                  type="number"
                  min={0}
                  value={subtotal}
                  onChange={(e) => setSubtotal(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="จำนวนคน" htmlFor="bs-n">
                <input
                  id="bs-n"
                  type="number"
                  min={1}
                  value={headcount}
                  onChange={(e) => setHeadcount(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
            </div>
          ) : (
            <div className="flex flex-col gap-4 mb-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-ink-secondary">รายชื่อคนหาร</span>
                <div className="flex flex-wrap gap-2">
                  {people.map((p) => (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-well px-2 py-1 text-xs"
                    >
                      {p}
                      <button
                        type="button"
                        onClick={() => removePerson(p)}
                        className="text-ink-muted hover:text-danger cursor-pointer"
                        aria-label={`ลบ ${p}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPerson}
                    onChange={(e) => setNewPerson(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addPerson())}
                    placeholder="เพิ่มชื่อเพื่อน..."
                    className={`${inputClass} py-1.5 text-xs min-w-0 flex-1`}
                  />
                  <button type="button" onClick={addPerson} className={`${buttonSecondaryClass} shrink-0`}>
                    <Plus className="w-3.5 h-3.5" /> เพิ่ม
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-ink-secondary">รายการอาหาร / สินค้า</span>
                <form
                  onSubmit={addItem}
                  className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto] gap-2"
                >
                  <input
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="ชื่อรายการ"
                    aria-label="ชื่อรายการอาหารหรือสินค้า"
                    className={`${inputClass} py-1.5 text-xs min-w-0`}
                  />
                  <input
                    type="number"
                    min={0}
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="ราคา"
                    aria-label="ราคารายการ"
                    className={`${numberInputClass} py-1.5 text-xs min-w-0`}
                  />
                  <button type="submit" className={`${buttonSecondaryClass} shrink-0`}>
                    เพิ่ม
                  </button>
                </form>

                <div className="flex flex-col gap-2 mt-1">
                  {items.map((it) => (
                    <div key={it.id} className="rounded-md border border-border bg-canvas p-2.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-ink">{it.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums">{formatBaht(it.price, 0)} บาท</span>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                            className="text-ink-muted hover:text-danger cursor-pointer"
                            aria-label="ลบรายการ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {people.map((p) => {
                          const active = it.sharedBy.includes(p);
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => toggleShare(it.id, p)}
                              className={`rounded-md border px-2 py-0.5 text-xs cursor-pointer ${
                                active
                                  ? "border-ink bg-well text-ink font-medium"
                                  : "border-border bg-surface text-ink-muted"
                              }`}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border">
            <Field label="Service Charge %">
              <input
                type="number"
                min={0}
                value={scPct}
                onChange={(e) => setScPct(e.target.value)}
                className={numberInputClass}
              />
            </Field>
            <Field label="ส่วนลด (บาท)">
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className={numberInputClass}
              />
            </Field>
            <Field label="ค่าส่ง (บาท)">
              <input
                type="number"
                min={0}
                value={delivery}
                onChange={(e) => setDelivery(e.target.value)}
                className={numberInputClass}
              />
            </Field>
            <Field label="ปัดเศษขึ้น">
              <select
                value={roundStep}
                onChange={(e) => setRoundStep(e.target.value)}
                className={inputClass}
              >
                <option value="0">ไม่ปัด</option>
                <option value="1">1 บาท</option>
                <option value="5">5 บาท</option>
                <option value="10">10 บาท</option>
              </select>
            </Field>
          </div>

          <label className="mt-3 inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={includeVat}
              onChange={(e) => setIncludeVat(e.target.checked)}
              className="accent-ink"
            />
            รวม VAT 7%
          </label>
        </div>
      </div>

      {/* Right Summary Ledger + PromptPay QR */}
      <div className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-20">
        <div className={wellClass}>
          <h2 className="text-sm font-semibold text-ink mb-3">สรุปยอดจ่าย</h2>

          <div className="flex flex-col gap-2 text-xs pb-3 border-b border-border">
            <div className="flex justify-between">
              <span className="text-ink-secondary">ยอดก่อน SC/VAT</span>
              <span className="font-mono tabular-nums">{formatBaht(computed.subtotal)} บาท</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">Service Charge ({scPct}%)</span>
              <span className="font-mono tabular-nums">{formatBaht(computed.sc)} บาท</span>
            </div>
            {includeVat && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">VAT 7%</span>
                <span className="font-mono tabular-nums">{formatBaht(computed.vat)} บาท</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 font-semibold">
              <span>รวมทั้งบิล</span>
              <span className="font-mono text-xl text-ink tabular-nums">{formatBaht(computed.total)} บาท</span>
            </div>
          </div>

          <div className="py-3 flex flex-col gap-2">
            {mode === "equal" ? (
              <div className="flex items-baseline justify-between py-1">
                <span className="text-xs text-ink-secondary">ตกคนละ ({headcount} คน)</span>
                <span className="font-mono text-xl font-semibold text-ink tabular-nums">
                  {formatBaht(computed.perPersonEqual)} บาท
                </span>
              </div>
            ) : (
              computed.shares.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => setSelectedPerson(s.name)}
                  className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs cursor-pointer transition-colors ${
                    selectedPerson === s.name
                      ? "border-ink bg-surface text-ink font-medium"
                      : "border-transparent border-b-border/60 hover:bg-surface/60"
                  }`}
                >
                  <span>{s.name}</span>
                  <span className="font-mono font-semibold tabular-nums">{formatBaht(s.amount)} บาท</span>
                </button>
              ))
            )}
          </div>

          <CopyButton text={lineSummary} label="คัดลอกส่ง LINE" variant="primary" className="w-full" />
        </div>

        <div className={sectionClass}>
          <h2 className="text-sm font-semibold text-ink mb-2.5">PromptPay QR</h2>
          <Field label="เบอร์มือถือ 10 หลัก หรือเลขบัตร/Tax ID 13 หลัก" htmlFor="bs-pp">
            <input
              id="bs-pp"
              type="text"
              value={promptPay}
              onChange={(e) => setPromptPay(e.target.value)}
              placeholder="081-234-5678"
              className={numberInputClass}
            />
          </Field>

          {ppCheck.type !== "invalid" && (
            <div className="mt-4 flex flex-col items-center gap-2">
              {mode === "itemized" && (
                <select
                  value={selectedPerson}
                  onChange={(e) => setSelectedPerson(e.target.value)}
                  className={`${inputClass} text-xs py-1.5`}
                  aria-label="เลือกยอด QR"
                >
                  <option value="__total__">ยอดรวมทั้งบิล ({formatBaht(computed.total)} บาท)</option>
                  {computed.shares.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({formatBaht(s.amount)} บาท)
                    </option>
                  ))}
                </select>
              )}
              <div className="w-[224px] h-[224px] rounded-lg border border-border bg-white p-3 flex items-center justify-center">
                {qrSvg && <div dangerouslySetInnerHTML={{ __html: qrSvg }} />}
              </div>
              <div className="text-xs text-ink-secondary font-mono tabular-nums">
                ยอด {formatBaht(qrAmount)} บาท
              </div>
              <button
                type="button"
                onClick={handleCopyQr}
                disabled={!qrSvg}
                className={buttonSecondaryClass}
              >
                {qrCopyStatus === "copied" ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
                {qrCopyStatus === "copied" ? "คัดลอกแล้ว" : qrCopyStatus === "error" ? "คัดลอกไม่ได้" : "คัดลอก QR"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
