"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProfile } from "@/lib/profile";
import { BrandMark } from "./BrandMark";
import { AppFooter } from "./AppFooter";
import { CommandPalette } from "./CommandPalette";
import { SettingsDialog } from "./SettingsDialog";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile, openSettings, openCommand } = useProfile();
  const isToolPage = pathname.startsWith("/tools/");

  return (
    <div className="flex min-h-dvh w-full flex-col bg-canvas">
      <header className="sticky top-0 z-30 h-14 border-b border-border bg-canvas/95 backdrop-blur-xs shrink-0">
        <div className="mx-auto flex h-full w-full max-w-[960px] items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:opacity-80 transition-opacity shrink-0"
            >
              <BrandMark className="w-[26px] h-[26px] shrink-0" />
              <span className="font-mono text-sm font-semibold tracking-tight truncate max-w-[160px] sm:max-w-none">{profile.appName}</span>
            </Link>
            {isToolPage && (
              <Link
                href="/"
                className="hidden sm:inline text-xs text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
              >
                เครื่องมือทั้งหมด
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openCommand}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-ink-secondary hover:border-border-strong hover:text-ink transition-colors cursor-pointer"
            >
              <span>ค้นหา</span>
              <kbd className="hidden sm:inline font-mono text-xs text-ink-muted">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => openSettings("profile")}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              ตั้งค่า
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[960px] mx-auto px-6 py-8">
        {children}
      </main>

      <AppFooter />

      <CommandPalette />
      <SettingsDialog />
    </div>
  );
}
