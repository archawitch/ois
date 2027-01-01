"use client";

import { useEffect } from "react";
import { getToolBySlug } from "@/lib/tools-registry";
import { useProfile } from "@/lib/profile";

export function ToolHeader({ slug }: { slug: string }) {
  const { profile, togglePinTool, recordRecentTool } = useProfile();
  const tool = getToolBySlug(slug);

  useEffect(() => {
    if (slug) recordRecentTool(slug);
  }, [slug, recordRecentTool]);

  if (!tool) return null;
  const isPinned = profile.pinnedTools.includes(tool.slug);

  return (
    <div className="flex items-center justify-between gap-4 border-b border-border pb-6 mb-8 no-print">
      <h1 className="text-xl font-semibold text-ink">{tool.title}</h1>
      <button
        type="button"
        onClick={() => togglePinTool(tool.slug)}
        aria-pressed={isPinned}
        className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          isPinned
            ? "border-accent text-accent bg-surface"
            : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
        }`}
      >
        {isPinned ? "ปักหมุดแล้ว" : "ปักหมุด"}
      </button>
    </div>
  );
}
