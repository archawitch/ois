"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, Pencil, RotateCcw } from "lucide-react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { CopyButton } from "../ui/CopyButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Field, inputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

interface TemplateItem {
  id: string;
  title: string;
  category: string;
  casual: string;
  formal: string;
}

const BUILTIN_TEMPLATES: TemplateItem[] = [
  {
    id: "sick",
    title: "แจ้งลาป่วย",
    category: "การลา",
    casual:
      "สวัสดีครับ/ค่ะ พี่{to}\nวันนี้ ({date}) ขออนุญาตลาป่วย เนื่องจาก{reason}นะครับ/คะ\nระหว่างนี้ฝากงาน{task}ให้{backup}ช่วยดูแทนครับ/ค่ะ ขอบคุณครับ/ค่ะ\n{sender}",
    formal:
      "เรียน คุณ{to}\n\nขออนุญาตแจ้งลาป่วยในวันที่ {date} เนื่องจาก{reason}\nในระหว่างที่ลา ได้ประสานงานเรื่อง{task} ให้คุณ{backup}เป็นผู้ดูแลชั่วคราวเรียบร้อยแล้วครับ/ค่ะ\n\nขอแสดงความนับถือ\n{sender}",
  },
  {
    id: "annual",
    title: "ขอลากิจ / พักร้อน",
    category: "การลา",
    casual:
      "สวัสดีครับ/ค่ะ พี่{to}\nขออนุญาตลาพักร้อนวันที่ {date} เนื่องจาก{reason}ครับ/ค่ะ\nงาน{task}เคลียร์ล่วงหน้าเรียบร้อยแล้ว หากมีเรื่องด่วนฝากติดต่อ{backup}ได้ครับ/ค่ะ\n{sender}",
    formal:
      "เรียน คุณ{to}\n\nขออนุญาตยื่นขอลาพักร้อนในวันที่ {date} เนื่องจาก{reason}\nทั้งนี้ได้ส่งมอบและสรุปงาน{task}ให้คุณ{backup}ช่วยประสานงานแทนในช่วงดังกล่าวเรียบร้อยแล้วครับ/ค่ะ\n\nจึงเรียนมาเพื่อโปรดพิจารณา\n{sender}",
  },
  {
    id: "wfh",
    title: "ขอทำงาน WFH",
    category: "การลา",
    casual:
      "สวัสดีครับ/ค่ะ พี่{to}\nวันที่ {date} ขออนุญาต WFH นะครับ/คะ เนื่องจาก{reason}\nช่วงเวลางานยังออนไลน์และติดต่อได้ตามปกติครับ/ค่ะ\n{sender}",
    formal:
      "เรียน คุณ{to}\n\nขออนุญาตปฏิบัติงานจากที่พัก (WFH) ในวันที่ {date} เนื่องจาก{reason}\nโดยยังคงพร้อมรับการติดต่อและประชุมออนไลน์ตามเวลาทำการปกติครับ/ค่ะ\n\nขอแสดงความนับถือ\n{sender}",
  },
  {
    id: "followup",
    title: "ติดตามงานแบบสุภาพ",
    category: "งาน",
    casual:
      "สวัสดีครับ/ค่ะ คุณ{to}\nขออนุญาตตามอัปเดตเรื่อง{task}ครับ/ค่ะ ไม่แน่ใจว่าสะดวกส่งหรืออัปเดตภายใน{date}ไหมครับ/คะ\nหากติดขัดตรงไหนบอกได้เลยครับ/ค่ะ ขอบคุณครับ/ค่ะ\n{sender}",
    formal:
      "เรียน คุณ{to}\n\nขออนุญาตติดตามความคืบหน้าเกี่ยวกับเรื่อง{task} เพื่อให้ทันตามกำหนดการในวันที่ {date}\nหากต้องการข้อมูลเพิ่มเติมหรือมีข้อจำกัดใดๆ สามารถแจ้งกลับได้ทันทีครับ/ค่ะ\n\nขอบคุณครับ/ค่ะ\n{sender}",
  },
  {
    id: "reschedule",
    title: "ขอเลื่อนนัดประชุม",
    category: "ประชุม",
    casual:
      "สวัสดีครับ/ค่ะ คุณ{to}\nขอโทษด้วยครับ/ค่ะ ขอเลื่อนนัดประชุมเรื่อง{task} เนื่องจาก{reason}\nไม่ทราบว่าสะดวกเป็นวันที่ {date} แทนไหมครับ/คะ\n{sender}",
    formal:
      "เรียน คุณ{to}\n\nต้องขออภัยเป็นอย่างสูง ขอความอนุเคราะห์เลื่อนกำหนดการประชุมเรื่อง{task} เนื่องจาก{reason}\nจึงขอเสนอวันนัดหมายใหม่เป็นวันที่ {date} หากสะดวกหรือต้องการปรับเวลา รบกวนแจ้งกลับครับ/ค่ะ\n\nขอแสดงความนับถือ\n{sender}",
  },
  {
    id: "submit",
    title: "ส่งงานให้ตรวจ",
    category: "งาน",
    casual:
      "สวัสดีครับ/ค่ะ คุณ{to}\nส่งงาน{task}ให้ช่วยรีวิวครับ/ค่ะ\nรบกวนคอมเมนต์กลับภายใน {date} นะครับ/คะ ขอบคุณครับ/ค่ะ\n{sender}",
    formal:
      "เรียน คุณ{to}\n\nขอนำส่งเอกสาร/งานเรื่อง{task} เพื่อให้ตรวจสอบและให้ข้อเสนอแนะครับ/ค่ะ\nหากมีความเห็นเพิ่มเติม สามารถแจ้งกลับมาได้ภายในวันที่ {date}\n\nขอแสดงความนับถือ\n{sender}",
  },
  {
    id: "resign",
    title: "แจ้งขอลาออก",
    category: "อื่น ๆ",
    casual:
      "เรียน พี่{to}\nขออนุญาตแจ้งความประสงค์ขอลาออกจากตำแหน่ง โดยมีผลวันทำงานวันสุดท้ายคือวันที่ {date} เนื่องจาก{reason}\nขอบคุณสำหรับโอกาสและคำแนะนำที่ผ่านมาครับ/ค่ะ ช่วงนี้จะรีบส่งมอบงาน{task}ให้{backup}เรียบร้อยที่สุดครับ/ค่ะ\n{sender}",
    formal:
      "เรียน คุณ{to}\n\nข้าพเจ้า {sender} ขออนุญาตแจ้งความประสงค์ขอลาออกจากตำแหน่ง โดยมีผลตั้งแต่วันที่ {date} เป็นต้นไป เนื่องจาก{reason}\nข้าพเจ้าขอขอบพระคุณสำหรับโอกาสและการสนับสนุนตลอดระยะเวลาที่ผ่านมา และพร้อมดำเนินการส่งมอบงาน{task}ให้คุณ{backup}อย่างครบถ้วน\n\nขอแสดงความนับถือ\n{sender}",
  },
];

interface CustomTemplate {
  id: string;
  title: string;
  body: string;
}

interface CustomVar {
  key: string;
  value: string;
}

type TemplateOverrides = Record<string, { casual?: string; formal?: string }>;

const BUILTIN_VAR_KEYS = new Set(["to", "date", "task", "reason", "backup", "sender"]);

export function OfficeTemplatesTool() {
  const [tone, setTone] = useState<"casual" | "formal">("casual");
  const [selectedId, setSelectedId] = useState<string>(BUILTIN_TEMPLATES[0].id);
  const [vars, setVars] = useState({
    to: "หัวหน้า",
    date: "พรุ่งนี้",
    reason: "มีอาการไข้และต้องไปพบแพทย์",
    task: "รายงานประจำสัปดาห์",
    backup: "ทีมงาน",
    sender: "",
  });

  const [customVars, setCustomVars] = useLocalStorage<CustomVar[]>("template-vars", []);
  const [newVarKey, setNewVarKey] = useState("");
  const [newVarValue, setNewVarValue] = useState("");
  const [varError, setVarError] = useState<string | null>(null);

  const [overrides, setOverrides] = useLocalStorage<TemplateOverrides>("template-overrides", {});
  const [customs, setCustoms] = useLocalStorage<CustomTemplate[]>("custom-templates", []);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");

  const [editingTemplate, setEditingTemplate] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");

  const activeBuiltin = BUILTIN_TEMPLATES.find((t) => t.id === selectedId);
  const activeCustom = customs.find((t) => t.id === selectedId);
  const hasOverride = Boolean(activeBuiltin && overrides[activeBuiltin.id]?.[tone] !== undefined);

  const activeRawTemplate = activeCustom
    ? activeCustom.body
    : activeBuiltin
    ? overrides[activeBuiltin.id]?.[tone] ?? activeBuiltin[tone]
    : "";

  const rendered = useMemo(() => {
    let text = activeRawTemplate
      .replaceAll("{to}", vars.to || "...")
      .replaceAll("{date}", vars.date || "...")
      .replaceAll("{reason}", vars.reason || "...")
      .replaceAll("{task}", vars.task || "...")
      .replaceAll("{backup}", vars.backup || "...")
      .replaceAll("{sender}", vars.sender || "[ชื่อของคุณ]");
    for (const cv of customVars) {
      text = text.replaceAll(`{${cv.key}}`, cv.value || `[${cv.key}]`);
    }
    return text;
  }, [activeRawTemplate, vars, customVars]);

  const selectTemplate = (id: string) => {
    setSelectedId(id);
    setEditingTemplate(false);
  };

  const startEditingTemplate = () => {
    if (activeCustom) {
      setEditTitle(activeCustom.title);
      setEditBody(activeCustom.body);
    } else if (activeBuiltin) {
      setEditTitle(activeBuiltin.title);
      setEditBody(activeRawTemplate);
    }
    setEditingTemplate(true);
  };

  const saveEditedTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeCustom) {
      if (!editTitle.trim() || !editBody.trim()) return;
      setCustoms((prev) =>
        prev.map((c) =>
          c.id === activeCustom.id ? { ...c, title: editTitle.trim(), body: editBody } : c
        )
      );
    } else if (activeBuiltin) {
      if (!editBody.trim()) return;
      setOverrides((prev) => ({
        ...prev,
        [activeBuiltin.id]: {
          ...prev[activeBuiltin.id],
          [tone]: editBody,
        },
      }));
    }
    setEditingTemplate(false);
  };

  const resetBuiltinOverride = () => {
    if (!activeBuiltin) return;
    setOverrides((prev) => {
      const next = { ...prev };
      if (!next[activeBuiltin.id]) return next;
      const entry = { ...next[activeBuiltin.id] };
      delete entry[tone];
      if (!entry.casual && !entry.formal) {
        delete next[activeBuiltin.id];
      } else {
        next[activeBuiltin.id] = entry;
      }
      return next;
    });
    setEditingTemplate(false);
  };

  const handleAddCustomVar = (e: React.FormEvent) => {
    e.preventDefault();
    const key = newVarKey.trim();
    if (!key) {
      setVarError("กรุณากรอกชื่อคีย์");
      return;
    }
    if (/[\s{}]/.test(key)) {
      setVarError("ชื่อคีย์ห้ามมีเว้นวรรคหรือปีกกา");
      return;
    }
    if (BUILTIN_VAR_KEYS.has(key) || customVars.some((cv) => cv.key === key)) {
      setVarError(`มีคีย์ {${key}} อยู่แล้ว`);
      return;
    }
    setVarError(null);
    setCustomVars((prev) => [...prev, { key, value: newVarValue }]);
    setNewVarKey("");
    setNewVarValue("");
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    const id = `custom-${Date.now()}`;
    setCustoms((prev) => [{ id, title: newTitle.trim(), body: newBody.trim() }, ...prev]);
    setSelectedId(id);
    setEditingTemplate(false);
    setNewTitle("");
    setNewBody("");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 flex flex-col gap-3">
        <h2 className="text-xs font-semibold text-ink">เลือกเทมเพลต</h2>
        <div className="flex flex-col gap-1">
          {BUILTIN_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTemplate(t.id)}
              className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                selectedId === t.id
                  ? "bg-well text-ink font-medium"
                  : "text-ink-secondary hover:bg-well hover:text-ink"
              }`}
            >
              <span>{t.title}</span>
              <span className="text-xs text-ink-muted">{t.category}</span>
            </button>
          ))}
        </div>

        {customs.length > 0 && (
          <div className="pt-2 border-t border-border flex flex-col gap-1">
            <span className="text-xs font-medium text-ink-muted px-1">เทมเพลตส่วนตัว</span>
            {customs.map((c) => (
              <div key={c.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => selectTemplate(c.id)}
                  className={`flex-1 rounded-md px-3 py-2 text-left text-xs transition-colors cursor-pointer truncate ${
                    selectedId === c.id
                      ? "bg-well text-ink font-medium"
                      : "text-ink-secondary hover:bg-well hover:text-ink"
                  }`}
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustoms((prev) => prev.filter((x) => x.id !== c.id));
                    if (selectedId === c.id) selectTemplate(BUILTIN_TEMPLATES[0].id);
                  }}
                  aria-label="ลบเทมเพลต"
                  className="p-1.5 text-ink-muted hover:text-danger cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSaveCustom} className="pt-3 border-t border-border flex flex-col gap-2">
          <span className="text-xs font-medium text-ink-muted">บันทึกเทมเพลตส่วนตัว</span>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="ชื่อเทมเพลต"
            className={`${inputClass} py-1.5 text-xs`}
          />
          <textarea
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder="เนื้อหา (ใช้ {to}, {date}, {task} หรือคีย์ที่เพิ่มเองได้)"
            className={`${inputClass} min-h-[72px] text-xs`}
          />
          <button type="submit" className={buttonSecondaryClass}>
            <Plus className="w-3.5 h-3.5" /> บันทึกเทมเพลต
          </button>
        </form>
      </div>

      <div className="lg:col-span-8 flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-ink">เติมข้อมูล</h2>
            {!activeCustom && (
              <SegmentedControl
                value={tone}
                onChange={(nextTone) => {
                  setTone(nextTone);
                  setEditingTemplate(false);
                }}
                options={[
                  { value: "casual", label: "สุภาพทั่วไป (LINE/Slack)" },
                  { value: "formal", label: "ทางการ (Email)" },
                ]}
              />
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Field label="ชื่อผู้รับ {to}">
              <input
                type="text"
                value={vars.to}
                onChange={(e) => setVars({ ...vars, to: e.target.value })}
                className={`${inputClass} text-xs py-1.5`}
              />
            </Field>
            <Field label="วันที่ {date}">
              <input
                type="text"
                value={vars.date}
                onChange={(e) => setVars({ ...vars, date: e.target.value })}
                className={`${inputClass} text-xs py-1.5`}
              />
            </Field>
            <Field label="ชื่องาน {task}">
              <input
                type="text"
                value={vars.task}
                onChange={(e) => setVars({ ...vars, task: e.target.value })}
                className={`${inputClass} text-xs py-1.5`}
              />
            </Field>
            <Field label="เหตุผล {reason}">
              <input
                type="text"
                value={vars.reason}
                onChange={(e) => setVars({ ...vars, reason: e.target.value })}
                className={`${inputClass} text-xs py-1.5`}
              />
            </Field>
            <Field label="ผู้ดูแลแทน {backup}">
              <input
                type="text"
                value={vars.backup}
                onChange={(e) => setVars({ ...vars, backup: e.target.value })}
                className={`${inputClass} text-xs py-1.5`}
              />
            </Field>
            <Field label="ชื่อผู้ส่ง {sender}">
              <input
                type="text"
                value={vars.sender}
                onChange={(e) => setVars({ ...vars, sender: e.target.value })}
                placeholder="ชื่อของคุณ"
                className={`${inputClass} text-xs py-1.5`}
              />
            </Field>

            {customVars.map((cv) => (
              <div key={cv.key} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`tpl-var-${cv.key}`} className="text-xs font-medium text-ink-secondary font-mono truncate">
                    {`{${cv.key}}`}
                  </label>
                  <button
                    type="button"
                    onClick={() => setCustomVars((prev) => prev.filter((item) => item.key !== cv.key))}
                    aria-label={`ลบตัวแปร ${cv.key}`}
                    className="text-ink-muted hover:text-danger cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  id={`tpl-var-${cv.key}`}
                  type="text"
                  value={cv.value}
                  onChange={(e) =>
                    setCustomVars((prev) =>
                      prev.map((item) => (item.key === cv.key ? { ...item, value: e.target.value } : item))
                    )
                  }
                  className={`${inputClass} text-xs py-1.5`}
                />
              </div>
            ))}
          </div>

          <form onSubmit={handleAddCustomVar} className="flex flex-col gap-1.5 pt-2 border-t border-border">
            <div className="grid grid-cols-1 sm:grid-cols-[10rem_minmax(0,1fr)_auto] gap-2">
              <input
                type="text"
                value={newVarKey}
                onChange={(e) => {
                  setNewVarKey(e.target.value);
                  setVarError(null);
                }}
                placeholder="คีย์ เช่น company"
                aria-label="ชื่อคีย์ตัวแปรใหม่"
                className={`${inputClass} py-1.5 text-xs font-mono min-w-0`}
              />
              <input
                type="text"
                value={newVarValue}
                onChange={(e) => setNewVarValue(e.target.value)}
                placeholder="ค่าเริ่มต้น (ไม่บังคับ)"
                aria-label="ค่าตัวแปรใหม่"
                className={`${inputClass} py-1.5 text-xs min-w-0`}
              />
              <button type="submit" className={`${buttonSecondaryClass} shrink-0 text-xs`}>
                <Plus className="w-3.5 h-3.5" /> เพิ่มตัวแปร
              </button>
            </div>
            {varError && <p className="text-xs text-danger">{varError}</p>}
          </form>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-ink">
              {editingTemplate ? "แก้ไขข้อความเทมเพลต" : "ข้อความพร้อมส่ง"}
            </h2>
            {!editingTemplate && (
              <div className="flex flex-wrap items-center gap-2">
                {hasOverride && (
                  <button
                    type="button"
                    onClick={resetBuiltinOverride}
                    className={`${buttonSecondaryClass} text-xs`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> คืนค่าเดิม
                  </button>
                )}
                <button
                  type="button"
                  onClick={startEditingTemplate}
                  className={`${buttonSecondaryClass} text-xs`}
                >
                  <Pencil className="w-3.5 h-3.5" /> แก้ไขเทมเพลต
                </button>
                <CopyButton text={rendered} label="คัดลอกข้อความ" variant="primary" />
              </div>
            )}
          </div>

          {editingTemplate ? (
            <form onSubmit={saveEditedTemplate} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              {activeCustom && (
                <Field label="ชื่อเทมเพลต" htmlFor="tpl-edit-title">
                  <input
                    id="tpl-edit-title"
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}
              <Field label="เนื้อหาเทมเพลต" htmlFor="tpl-edit-body" hint="ใช้ {key} เพื่อแทนค่า">
                <textarea
                  id="tpl-edit-body"
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className={`${inputClass} min-h-[180px] leading-relaxed`}
                />
              </Field>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTemplate(false)}
                  className={buttonSecondaryClass}
                >
                  ยกเลิก
                </button>
                <button type="submit" className={buttonPrimaryClass}>
                  บันทึก
                </button>
              </div>
            </form>
          ) : (
            <pre className="whitespace-pre-wrap rounded-md border border-border bg-canvas p-4 text-sm leading-relaxed text-ink font-sans">
              {rendered}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
