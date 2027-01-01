"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { readStorage, removeStorage, writeStorage } from "./storage";
import { DEFAULT_ACCENT, applyAccentToRoot, type AccentConfig } from "./accent";
import { DEFAULT_APP_NAME, normalizeStoredAppName } from "./app-name";

export type ThemePreference = "system" | "light" | "dark";

export interface UserProfile {
  appName: string;
  baseSalary: number;
  workDaysPerMonth: number;
  workHoursPerDay: number;
  pvdRate: number;
  ssoWageCap: number;
  paydayMode: "day" | "eom";
  paydayDay: number;
  pinnedTools: string[];
  recentTools: string[];
}

export const DEFAULT_PROFILE: UserProfile = {
  appName: DEFAULT_APP_NAME,
  baseSalary: 35000,
  workDaysPerMonth: 30,
  workHoursPerDay: 8,
  pvdRate: 5,
  ssoWageCap: 17500,
  paydayMode: "day",
  paydayDay: 25,
  pinnedTools: ["ot", "salary-tax", "bill-split", "text-tools", "watermark", "signature"],
  recentTools: [],
};

interface ProfileContextValue {
  profile: UserProfile;
  hydrated: boolean;
  updateProfile: (patch: Partial<UserProfile>) => void;
  togglePinTool: (slug: string) => void;
  recordRecentTool: (slug: string) => void;
  theme: ThemePreference;
  systemScheme: "light" | "dark";
  setTheme: (next: ThemePreference) => void;
  accent: AccentConfig;
  setAccent: (next: AccentConfig) => void;
  savedSignature: string | null;
  setSavedSignature: (dataUrl: string | null) => void;
  settingsOpen: boolean;
  settingsTab: "profile" | "signature" | "theme" | "backup";
  openSettings: (tab?: "profile" | "signature" | "theme" | "backup") => void;
  closeSettings: () => void;
  commandOpen: boolean;
  openCommand: () => void;
  closeCommand: () => void;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

function applyColorSchemeMeta(pref: ThemePreference) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = pref === "system" ? "light dark" : pref;
  if (meta) {
    meta.setAttribute("content", content);
  }
}

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [hydrated, setHydrated] = useState(false);
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">("light");
  const [accent, setAccentState] = useState<AccentConfig>(DEFAULT_ACCENT);
  const [savedSignature, setSavedSignatureState] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"profile" | "signature" | "theme" | "backup">("profile");
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    const saved = readStorage<Partial<UserProfile>>("profile", {});
    setProfile({
      ...DEFAULT_PROFILE,
      ...saved,
      appName: normalizeStoredAppName(saved.appName),
    });

    const savedAccent = readStorage<Partial<AccentConfig>>("accent", {});
    const nextAccent: AccentConfig = { ...DEFAULT_ACCENT, ...savedAccent };
    setAccentState(nextAccent);
    applyAccentToRoot(nextAccent);

    const sig = readStorage<string | null>("signature-image", null);
    setSavedSignatureState(typeof sig === "string" && sig.startsWith("data:image/") ? sig : null);

    try {
      const storedTheme = window.localStorage.getItem("color-scheme");
      if (storedTheme === "light" || storedTheme === "dark") {
        setThemeState(storedTheme);
        applyColorSchemeMeta(storedTheme);
      } else {
        setThemeState("system");
        applyColorSchemeMeta("system");
      }
    } catch {
      // Ignore storage restrictions
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemScheme(mq.matches ? "dark" : "light");
    const onMqChange = (e: MediaQueryListEvent) => setSystemScheme(e.matches ? "dark" : "light");
    mq.addEventListener("change", onMqChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === "color-scheme") {
        const next: ThemePreference =
          e.newValue === "light" || e.newValue === "dark" ? e.newValue : "system";
        setThemeState(next);
        applyColorSchemeMeta(next);
      }
      if (e.key === "ois:v1:profile" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Partial<UserProfile>;
          setProfile({
            ...DEFAULT_PROFILE,
            ...parsed,
            appName: normalizeStoredAppName(parsed.appName),
          });
        } catch {
          // Ignore invalid JSON
        }
      }
      if (e.key === "ois:v1:accent" && e.newValue) {
        try {
          const parsed = { ...DEFAULT_ACCENT, ...(JSON.parse(e.newValue) as Partial<AccentConfig>) };
          setAccentState(parsed);
          applyAccentToRoot(parsed);
        } catch {
          // Ignore invalid JSON
        }
      }
      if (e.key === "ois:v1:signature-image") {
        if (!e.newValue) {
          setSavedSignatureState(null);
        } else {
          try {
            const parsed = JSON.parse(e.newValue) as unknown;
            setSavedSignatureState(typeof parsed === "string" && parsed.startsWith("data:image/") ? parsed : null);
          } catch {
            setSavedSignatureState(null);
          }
        }
      }
    };
    window.addEventListener("storage", onStorage);
    setHydrated(true);

    return () => {
      mq.removeEventListener("change", onMqChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const expected = `${profile.appName} — เครื่องมือพนักงานออฟฟิศ`;
    const defaultTitle = `${DEFAULT_APP_NAME} — เครื่องมือพนักงานออฟฟิศ`;
    if (document.title !== expected) {
      document.title = expected;
    }
    if (profile.appName === DEFAULT_APP_NAME) return;

    // Next.js App Router metadata can overwrite <title> back to the static default after hydration
    const observer = new MutationObserver(() => {
      if (document.title === defaultTitle) {
        document.title = expected;
      }
    });
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [hydrated, profile.appName, pathname]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => {
      const next: UserProfile = {
        ...prev,
        ...patch,
        appName:
          patch.appName !== undefined
            ? normalizeStoredAppName(patch.appName)
            : prev.appName,
      };
      writeStorage("profile", next);
      return next;
    });
  }, []);

  const togglePinTool = useCallback((slug: string) => {
    setProfile((prev) => {
      const exists = prev.pinnedTools.includes(slug);
      const pinnedTools = exists
        ? prev.pinnedTools.filter((s) => s !== slug)
        : [...prev.pinnedTools, slug];
      const next = { ...prev, pinnedTools };
      writeStorage("profile", next);
      return next;
    });
  }, []);

  const recordRecentTool = useCallback(
    (slug: string) => {
      if (!hydrated) return;
      setProfile((prev) => {
        const filtered = prev.recentTools.filter((s) => s !== slug);
        const recentTools = [slug, ...filtered].slice(0, 6);
        if (
          recentTools.length === prev.recentTools.length &&
          recentTools.every((s, idx) => s === prev.recentTools[idx])
        ) {
          return prev;
        }
        const next = { ...prev, recentTools };
        writeStorage("profile", next);
        return next;
      });
    },
    [hydrated]
  );

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    applyColorSchemeMeta(next);
    try {
      if (next === "system") {
        window.localStorage.removeItem("color-scheme");
      } else {
        window.localStorage.setItem("color-scheme", next);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setAccent = useCallback((next: AccentConfig) => {
    setAccentState(next);
    writeStorage("accent", next);
    applyAccentToRoot(next);
  }, []);

  const setSavedSignature = useCallback((dataUrl: string | null) => {
    setSavedSignatureState(dataUrl);
    if (dataUrl) {
      writeStorage("signature-image", dataUrl);
    } else {
      removeStorage("signature-image");
    }
  }, []);

  const openSettings = useCallback((tab: "profile" | "signature" | "theme" | "backup" = "profile") => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const openCommand = useCallback(() => setCommandOpen(true), []);
  const closeCommand = useCallback(() => setCommandOpen(false), []);

  return (
    <ProfileContext.Provider
      value={{
        profile,
        hydrated,
        updateProfile,
        togglePinTool,
        recordRecentTool,
        theme,
        systemScheme,
        setTheme,
        accent,
        setAccent,
        savedSignature,
        setSavedSignature,
        settingsOpen,
        settingsTab,
        openSettings,
        closeSettings,
        commandOpen,
        openCommand,
        closeCommand,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useProfile must be used inside ProfileProvider");
  }
  return ctx;
}
