"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useProfile } from "@/lib/profile";
import { TOOLS, TOOL_CATEGORIES } from "@/lib/tools-registry";
import { NativeDialog } from "./ui/NativeDialog";

export function CommandPalette() {
  const { profile, commandOpen, closeCommand } = useProfile();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const homeItem = {
      href: "/",
      title: "เครื่องมือทั้งหมด",
      categoryLabel: profile.appName,
      slug: "__home__",
    };

    const filteredTools = TOOLS.filter((t) => {
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.shortTitle.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    }).map((t) => ({
      href: `/tools/${t.slug}`,
      title: t.title,
      categoryLabel: TOOL_CATEGORIES.find((c) => c.id === t.category)?.label ?? "",
      slug: t.slug,
    }));

    const showHome = !q || "หน้าหลัก เครื่องมือทั้งหมด home".includes(q);
    return showHome ? [homeItem, ...filteredTools] : filteredTools;
  }, [query, profile.appName]);

  useEffect(() => {
    if (commandOpen) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [commandOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const selectItem = (href: string) => {
    closeCommand();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter" && items[activeIndex]) {
      e.preventDefault();
      selectItem(items[activeIndex].href);
    }
  };

  return (
    <NativeDialog open={commandOpen} onClose={closeCommand} title="ค้นหาเครื่องมือ" hideHeader maxWidthClass="max-w-lg">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <input
          ref={inputRef}
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="ค้นหาเครื่องมือ เช่น โอที, ภาษี, หารบิล, ลายเซ็น"
          className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted outline-none focus:outline-none focus-visible:outline-none"
        />
        <kbd className="hidden sm:inline font-mono text-xs text-ink-muted">ESC</kbd>
      </div>

      <div className="max-h-[55dvh] overflow-y-auto">
        {items.length === 0 ? (
          <div className="py-10 text-center text-sm text-ink-muted">ไม่พบเครื่องมือที่ตรงกับ &ldquo;{query}&rdquo;</div>
        ) : (
          <ul role="listbox" className="divide-y divide-border">
            {items.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <li key={item.slug} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectItem(item.href)}
                    className={`w-full flex items-center justify-between gap-4 px-4 py-3 text-left transition-colors cursor-pointer ${
                      active ? "bg-well text-ink" : "text-ink row-interactive"
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium truncate">{item.title}</span>
                      <span className="text-xs text-ink-muted shrink-0">{item.categoryLabel}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </NativeDialog>
  );
}
