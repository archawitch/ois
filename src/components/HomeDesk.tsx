"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useProfile } from "@/lib/profile";
import { useQueryParam } from "@/lib/use-query-param";
import { TOOLS, TOOL_CATEGORIES, getToolBySlug, type ToolCategoryId } from "@/lib/tools-registry";
import { SegmentedControl } from "./ui/SegmentedControl";
import { inputClass } from "./ui/Field";
import { QuickNotesTool } from "./tools/QuickNotesTool";
import { WhiteboardTool } from "./tools/WhiteboardTool";

const VIEWS = ["tools", "notes", "whiteboard"] as const;
const CAT_IDS = ["all", "money", "time", "work", "text", "files"] as const;

export function HomeDesk() {
  const { profile, togglePinTool } = useProfile();
  const [view, setView] = useQueryParam<"tools" | "notes" | "whiteboard">("view", "tools", VIEWS);
  const [selectedCategory, setSelectedCategory] = useQueryParam<ToolCategoryId | "all">("cat", "all", CAT_IDS);
  const [filterText, setFilterText] = useQueryParam<string>("q", "");

  const pinnedSet = useMemo(() => new Set(profile.pinnedTools), [profile.pinnedTools]);

  const pinnedTools = useMemo(
    () =>
      profile.pinnedTools
        .map((slug) => getToolBySlug(slug))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [profile.pinnedTools]
  );

  const categoryLabelMap = useMemo(() => {
    const map = new Map<ToolCategoryId, string>();
    for (const c of TOOL_CATEGORIES) map.set(c.id, c.label);
    return map;
  }, []);

  const normalizedQuery = filterText.trim().toLowerCase();

  const filteredTools = useMemo(() => {
    return TOOLS.filter((t) => {
      if (selectedCategory !== "all" && t.category !== selectedCategory) return false;
      if (!normalizedQuery) return true;
      return (
        t.title.toLowerCase().includes(normalizedQuery) ||
        t.shortTitle.toLowerCase().includes(normalizedQuery) ||
        t.description.toLowerCase().includes(normalizedQuery) ||
        t.keywords.some((k) => k.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [normalizedQuery, selectedCategory]);

  const groupedTools = useMemo(() => {
    if (selectedCategory !== "all" || normalizedQuery) {
      return [{ id: "result", label: "", tools: filteredTools }];
    }
    return TOOL_CATEGORIES.map((cat) => ({
      id: cat.id,
      label: cat.label,
      tools: TOOLS.filter((t) => t.category === cat.id),
    }));
  }, [selectedCategory, normalizedQuery, filteredTools]);

  return (
    <div className="flex flex-col gap-8">
      {/* Clean Top Bar: View Tabs + Inline Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border">
        <SegmentedControl
          value={view}
          onChange={setView}
          className="border-b-0"
          options={[
            { value: "tools", label: "เครื่องมือ" },
            { value: "notes", label: "จดด่วน" },
            { value: "whiteboard", label: "ไวท์บอร์ด" },
          ]}
        />

        {view === "tools" && (
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="กรองเครื่องมือ..."
            aria-label="กรองเครื่องมือ"
            className={`${inputClass} sm:w-64 mb-2`}
          />
        )}
      </div>

      {view === "tools" ? (
        <div className="flex flex-col gap-8">
          {/* Pinned Section — GitHub-style clean repo cards */}
          {pinnedTools.length > 0 && !normalizedQuery && selectedCategory === "all" && (
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-ink">ปักหมุด</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pinnedTools.map((tool) => (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="rounded-lg border border-border bg-surface card-interactive transition-colors flex h-full flex-col justify-between gap-3 p-4"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold text-ink">
                        {tool.shortTitle}
                      </span>
                      <p className="text-xs text-ink-secondary leading-relaxed line-clamp-2">
                        {tool.description}
                      </p>
                    </div>
                    <span className="text-xs text-ink-muted">
                      {categoryLabelMap.get(tool.category)}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Category Filter Links */}
          <nav aria-label="หมวดหมู่เครื่องมือ" className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`text-xs transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === "all"
                  ? "font-semibold text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              ทั้งหมด
            </button>
            {TOOL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? "font-semibold text-ink"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </nav>

          {/* Precision Single-Column Directory */}
          {filteredTools.length === 0 ? (
            <div className="py-12 text-sm text-ink-muted">
              ไม่พบเครื่องมือที่ตรงกับ &ldquo;{filterText}&rdquo;
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {groupedTools.map((group) => (
                <section key={group.id} className="flex flex-col">
                  {group.label && (
                    <h2 className="text-sm font-semibold text-ink pb-3 border-b border-border">
                      {group.label}
                    </h2>
                  )}
                  <ul className={`divide-y divide-border ${group.label ? "border-b border-border" : "border-t border-b border-border"}`}>
                    {group.tools.map((tool) => {
                      const pinned = pinnedSet.has(tool.slug);
                      return (
                        <li key={tool.slug} className="group flex items-center row-interactive transition-colors">
                          <Link
                            href={`/tools/${tool.slug}`}
                            className="flex flex-1 flex-col sm:flex-row sm:items-center gap-1 sm:gap-6 py-3 px-2 min-w-0"
                          >
                            <span className="text-sm font-medium text-ink sm:w-52 shrink-0">
                              {tool.shortTitle}
                            </span>
                            <span className="text-sm text-ink-secondary flex-1 min-w-0">
                              {tool.description}
                            </span>
                          </Link>

                          <div className="flex items-center gap-3 pr-2 shrink-0">
                            {!pinned && (
                              <button
                                type="button"
                                onClick={() => togglePinTool(tool.slug)}
                                aria-label={`ปักหมุด ${tool.shortTitle}`}
                                className="text-xs text-ink-muted hover:text-ink transition-opacity cursor-pointer whitespace-nowrap [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100"
                              >
                                ปักหมุด
                              </button>
                            )}
                            <Link
                              href={`/tools/${tool.slug}`}
                              aria-label={`เปิด ${tool.shortTitle}`}
                              className="text-ink-muted p-1"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      ) : view === "notes" ? (
        <QuickNotesTool showDateHeader />
      ) : (
        <WhiteboardTool />
      )}
    </div>
  );
}
