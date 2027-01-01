"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, Check } from "lucide-react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { toISODateLocal } from "@/lib/thai-holidays";
import { CopyButton } from "../ui/CopyButton";
import { Field, inputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

interface ActionItem {
  id: string;
  task: string;
  owner: string;
  due: string;
  done: boolean;
}

interface MeetingNote {
  id: string;
  title: string;
  date: string;
  attendees: string;
  summary: string;
  actions: ActionItem[];
}

function makeEmptyMeeting(): MeetingNote {
  return {
    id: `m-${Date.now()}`,
    title: "ประชุมทีมประจำสัปดาห์",
    date: typeof window !== "undefined" ? toISODateLocal(new Date()) : "2027-01-01",
    attendees: "",
    summary: "",
    actions: [],
  };
}

export function MeetingNotesTool() {
  const [notes, setNotes, hydrated] = useLocalStorage<MeetingNote[]>("meetings", []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [newTask, setNewTask] = useState("");
  const [newOwner, setNewOwner] = useState("");
  const [newDue, setNewDue] = useState("");

  const activeNote = notes.find((n) => n.id === activeId) ?? notes[0] ?? null;

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q));
  }, [notes, search]);

  const createNote = () => {
    const n = makeEmptyMeeting();
    setNotes((prev) => [n, ...prev]);
    setActiveId(n.id);
  };

  const updateActive = (patch: Partial<MeetingNote>) => {
    if (!activeNote) return;
    setNotes((prev) => prev.map((n) => (n.id === activeNote.id ? { ...n, ...patch } : n)));
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (activeId === id) setActiveId(null);
  };

  const addAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || !newTask.trim()) return;
    const item: ActionItem = {
      id: `${Date.now()}`,
      task: newTask.trim(),
      owner: newOwner.trim(),
      due: newDue,
      done: false,
    };
    updateActive({ actions: [...activeNote.actions, item] });
    setNewTask("");
    setNewOwner("");
    setNewDue("");
  };

  const lineExport = useMemo(() => {
    if (!activeNote) return "";
    return [
      `สรุปประชุม: ${activeNote.title}`,
      `วันที่: ${activeNote.date}`,
      activeNote.attendees ? `ผู้เข้าร่วม: ${activeNote.attendees}` : "",
      activeNote.summary ? `\nข้อสรุป:\n${activeNote.summary}` : "",
      activeNote.actions.length
        ? `\nAction Items:\n${activeNote.actions
            .map((a) => `${a.done ? "[x]" : "[ ]"} ${a.task}${a.owner ? ` (@${a.owner})` : ""}${a.due ? ` ภายใน ${a.due}` : ""}`)
            .join("\n")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
  }, [activeNote]);

  const mdExport = useMemo(() => {
    if (!activeNote) return "";
    return [
      `# ${activeNote.title}`,
      `- **วันที่:** ${activeNote.date}`,
      activeNote.attendees ? `- **ผู้เข้าร่วม:** ${activeNote.attendees}` : "",
      `\n## ข้อสรุป / การตัดสินใจ\n${activeNote.summary || "-"}`,
      `\n## Action Items\n${
        activeNote.actions.length
          ? activeNote.actions
              .map((a) => `- [${a.done ? "x" : " "}] ${a.task} (${a.owner || "-"} | ${a.due || "-"})`)
              .join("\n")
          : "-"
      }`,
    ]
      .filter(Boolean)
      .join("\n");
  }, [activeNote]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 flex flex-col gap-3 no-print">
        <button type="button" onClick={createNote} className={buttonSecondaryClass}>
          สร้างบันทึกประชุมใหม่
        </button>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาบันทึก..."
          className={`${inputClass} py-1.5 text-xs`}
        />

        <div className="flex flex-col gap-1 max-h-96 overflow-y-auto">
          {!hydrated ? null : filteredNotes.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">ยังไม่มีบันทึกประชุม</p>
          ) : (
            filteredNotes.map((n) => (
              <div
                key={n.id}
                className={`flex items-center justify-between gap-2 rounded-md px-3 py-2 text-xs transition-colors ${
                  activeNote?.id === n.id
                    ? "bg-well text-ink font-medium"
                    : "row-interactive text-ink-secondary"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(n.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="truncate">{n.title || "ไม่มีชื่อ"}</div>
                  <div className="text-xs font-mono opacity-75">{n.date}</div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteNote(n.id)}
                  aria-label="ลบบันทึก"
                  className="p-1 text-ink-muted hover:text-danger cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="print-card lg:col-span-8 flex flex-col gap-4 lg:border-l lg:border-border lg:pl-8">
        {!activeNote ? (
          <div className="py-12 text-center flex flex-col items-center gap-3">
            <p className="text-sm text-ink-secondary">ยังไม่ได้เลือกบันทึกประชุม</p>
            <button type="button" onClick={createNote} className={buttonPrimaryClass}>
              <Plus className="w-4 h-4" /> สร้างบันทึกแรก
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 no-print">
              <span className="text-xs text-ink-muted">บันทึกอัตโนมัติในเครื่อง</span>
              <div className="flex flex-wrap gap-2">
                <CopyButton text={lineExport} label="คัดลอก LINE" variant="primary" />
                <CopyButton text={mdExport} label="คัดลอก Markdown" />
                <button type="button" onClick={() => window.print()} className={buttonSecondaryClass}>
                  พิมพ์ / PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="หัวข้อการประชุม" className="sm:col-span-2">
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => updateActive({ title: e.target.value })}
                  className={`${inputClass} font-semibold`}
                />
              </Field>
              <Field label="วันที่">
                <input
                  type="date"
                  value={activeNote.date}
                  onChange={(e) => updateActive({ date: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="ผู้เข้าร่วม">
              <input
                type="text"
                value={activeNote.attendees}
                onChange={(e) => updateActive({ attendees: e.target.value })}
                placeholder="เช่น เอก, มิ้นท์, ทีม Product"
                className={inputClass}
              />
            </Field>

            <Field label="ข้อสรุป / การตัดสินใจ">
              <textarea
                value={activeNote.summary}
                onChange={(e) => updateActive({ summary: e.target.value })}
                placeholder="จดประเด็นสำคัญที่ตกลงกัน..."
                className={`${inputClass} min-h-[140px] leading-relaxed`}
              />
            </Field>

            <div className="flex flex-col gap-3 pt-2 border-t border-border">
              <h3 className="text-xs font-semibold text-ink">Action Items</h3>
              <form onSubmit={addAction} className="grid grid-cols-1 sm:grid-cols-12 gap-2 no-print">
                <input
                  type="text"
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="งานที่ต้องทำ"
                  className={`${inputClass} sm:col-span-6 py-1.5 text-xs`}
                />
                <input
                  type="text"
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  placeholder="ผู้รับผิดชอบ"
                  className={`${inputClass} sm:col-span-3 py-1.5 text-xs`}
                />
                <div className="flex gap-2 sm:col-span-3">
                  <input
                    type="date"
                    value={newDue}
                    onChange={(e) => setNewDue(e.target.value)}
                    className={`${inputClass} py-1.5 text-xs min-w-0`}
                  />
                  <button type="submit" className={buttonSecondaryClass} aria-label="เพิ่มงาน">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>

              <div className="flex flex-col gap-2">
                {activeNote.actions.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 rounded-md border border-border bg-canvas px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateActive({
                          actions: activeNote.actions.map((x) => (x.id === a.id ? { ...x, done: !x.done } : x)),
                        })
                      }
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border cursor-pointer ${
                        a.done ? "border-positive bg-positive text-canvas" : "border-border-strong bg-surface"
                      }`}
                    >
                      {a.done && <Check className="w-3 h-3" />}
                    </button>
                    <span className={`flex-1 ${a.done ? "line-through text-ink-muted" : "text-ink"}`}>{a.task}</span>
                    {a.owner && <span className="text-xs text-ink-secondary">@{a.owner}</span>}
                    {a.due && <span className="font-mono text-xs text-ink-muted">{a.due}</span>}
                    <button
                      type="button"
                      onClick={() =>
                        updateActive({ actions: activeNote.actions.filter((x) => x.id !== a.id) })
                      }
                      className="no-print text-ink-muted hover:text-danger cursor-pointer"
                      aria-label="ลบงาน"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
