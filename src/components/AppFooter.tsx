"use client";

import { useProfile } from "@/lib/profile";
import { DEFAULT_APP_NAME } from "@/lib/app-name";

const CURRENT_YEAR = new Date().getFullYear();

export function AppFooter() {
  const { openSettings } = useProfile();

  return (
    <footer className="border-t border-border bg-canvas shrink-0">
      <div className="mx-auto flex w-full max-w-[960px] items-center justify-between gap-4 px-6 py-6">
        <span className="font-mono text-xs text-ink-muted">
          © {CURRENT_YEAR} {DEFAULT_APP_NAME}
        </span>

        <button
          type="button"
          onClick={() => openSettings("backup")}
          className="py-1.5 text-xs text-ink-secondary [@media(hover:hover)]:hover:text-ink transition-colors cursor-pointer"
        >
          สำรองข้อมูล
        </button>
      </div>
    </footer>
  );
}
