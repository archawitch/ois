"use client";

import { useEffect, useState } from "react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { formatThaiDate } from "@/lib/thai-holidays";
import { CopyButton } from "../ui/CopyButton";
import { inputClass, buttonSecondaryClass } from "../ui/Field";

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

interface QuickNotesToolProps {
  showDateHeader?: boolean;
}

export function QuickNotesTool({ showDateHeader = false }: QuickNotesToolProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [scratchpad, setScratchpad] = useLocalStorage<string>("scratchpad", "");
  const [todos, setTodos, todosHydrated] = useLocalStorage<TodoItem[]>("todos", []);
  const [newTodo, setNewTodo] = useState("");

  useEffect(() => {
    setNow(new Date());
  }, []);

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTodo.trim();
    if (!text) return;
    setTodos((prev) => [{ id: `${Date.now()}`, text, done: false }, ...prev]);
    setNewTodo("");
  };

  const toggleTodo = (id: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const removeTodo = (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const clearDoneTodos = () => {
    setTodos((prev) => prev.filter((t) => !t.done));
  };

  const doneCount = todos.filter((t) => t.done).length;

  return (
    <div className="flex flex-col gap-8">
      {showDateHeader ? (
        <h1 className="text-xl font-semibold text-ink">
          {now ? formatThaiDate(now, "full") : "จดด่วน"}
        </h1>
      ) : now ? (
        <p className="text-xs text-ink-muted">{formatThaiDate(now, "full")}</p>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">กระดานจดด่วน</h2>
            <div className="flex items-center gap-2">
              <CopyButton text={scratchpad} label="คัดลอก" variant="ghost" />
              {scratchpad && (
                <button
                  type="button"
                  onClick={() => setScratchpad("")}
                  className="text-xs text-ink-muted hover:text-danger px-2 py-1 cursor-pointer"
                >
                  ล้าง
                </button>
              )}
            </div>
          </div>
          <textarea
            value={scratchpad}
            onChange={(e) => setScratchpad(e.target.value)}
            placeholder="จดข้อความชั่วคราว เลขบัญชี หรือร่างเมล"
            className="min-h-[260px] w-full resize-y rounded-lg border border-border bg-surface p-4 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none font-mono"
          />
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">รายการวันนี้</h2>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-ink-muted tabular-nums">
                {doneCount}/{todos.length}
              </span>
              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={clearDoneTodos}
                  className="text-xs text-ink-muted hover:text-danger cursor-pointer"
                >
                  ล้างที่เสร็จแล้ว
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleAddTodo} className="flex gap-2">
            <input
              type="text"
              value={newTodo}
              onChange={(e) => setNewTodo(e.target.value)}
              placeholder="เพิ่มงานที่ต้องทำ"
              className={`${inputClass} min-w-0 flex-1`}
            />
            <button type="submit" className={`${buttonSecondaryClass} shrink-0`}>
              เพิ่ม
            </button>
          </form>

          <ul className="divide-y divide-border border-t border-b border-border">
            {!todosHydrated ? null : todos.length === 0 ? (
              <li className="py-8 text-sm text-ink-muted">ไม่มีรายการค้าง</li>
            ) : (
              todos.map((item) => (
                <li key={item.id} className="group flex items-center gap-3 py-3">
                  <label className="flex flex-1 items-center gap-3 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => toggleTodo(item.id)}
                      className="h-4 w-4 accent-accent cursor-pointer shrink-0"
                    />
                    <span
                      className={`flex-1 text-sm min-w-0 break-words ${
                        item.done ? "line-through text-ink-muted" : "text-ink"
                      }`}
                    >
                      {item.text}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeTodo(item.id)}
                    className="text-xs text-ink-muted [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100 hover:text-danger cursor-pointer"
                  >
                    ลบ
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
