export type AccentPresetId = "ink" | "blue" | "emerald" | "navy" | "rose" | "amber" | "custom";

export interface AccentPreset {
  id: Exclude<AccentPresetId, "custom">;
  label: string;
  light: string;
  lightHover: string;
  lightFg: "#FFFFFF" | "#111113";
  lightMark: string;
  dark: string;
  darkHover: string;
  darkFg: "#FFFFFF" | "#111113";
  darkMark: string;
  swatch: string;
}

export interface AccentConfig {
  preset: AccentPresetId;
  customHex: string;
}

export const DEFAULT_ACCENT: AccentConfig = {
  preset: "ink",
  customHex: "#1D4ED8",
};

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: "ink",
    label: "โมโนโครม",
    light: "#111113",
    lightHover: "#27272A",
    lightFg: "#FFFFFF",
    lightMark: "#71717A",
    dark: "#F3F4F6",
    darkHover: "#E5E7EB",
    darkFg: "#111113",
    darkMark: "#A1A1AA",
    swatch: "light-dark(#111113, #F3F4F6)",
  },
  {
    id: "blue",
    label: "น้ำเงิน",
    light: "#1D4ED8",
    lightHover: "#1E40AF",
    lightFg: "#FFFFFF",
    lightMark: "#1D4ED8",
    dark: "#60A5FA",
    darkHover: "#93C5FD",
    darkFg: "#111113",
    darkMark: "#60A5FA",
    swatch: "light-dark(#1D4ED8, #60A5FA)",
  },
  {
    id: "emerald",
    label: "เขียวเข้ม",
    light: "#0F766E",
    lightHover: "#115E59",
    lightFg: "#FFFFFF",
    lightMark: "#0F766E",
    dark: "#34D399",
    darkHover: "#6EE7B7",
    darkFg: "#111113",
    darkMark: "#34D399",
    swatch: "light-dark(#0F766E, #34D399)",
  },
  {
    id: "navy",
    label: "กรมท่า",
    light: "#3730A3",
    lightHover: "#312E81",
    lightFg: "#FFFFFF",
    lightMark: "#3730A3",
    dark: "#818CF8",
    darkHover: "#A5B4FC",
    darkFg: "#111113",
    darkMark: "#818CF8",
    swatch: "light-dark(#3730A3, #818CF8)",
  },
  {
    id: "rose",
    label: "แดงเข้ม",
    light: "#BE123C",
    lightHover: "#9F1239",
    lightFg: "#FFFFFF",
    lightMark: "#BE123C",
    dark: "#FB7185",
    darkHover: "#FDA4AF",
    darkFg: "#111113",
    darkMark: "#FB7185",
    swatch: "light-dark(#BE123C, #FB7185)",
  },
  {
    id: "amber",
    label: "อำพัน",
    light: "#B45309",
    lightHover: "#92400E",
    lightFg: "#FFFFFF",
    lightMark: "#B45309",
    dark: "#FBBF24",
    darkHover: "#FCD34D",
    darkFg: "#111113",
    darkMark: "#FBBF24",
    swatch: "light-dark(#B45309, #FBBF24)",
  },
];

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [29, 78, 216];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function getContrastForeground(hex: string): "#FFFFFF" | "#111113" {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Exact WCAG contrast ratio crossover between #FFFFFF (1.0) and #111113 (~0.0056)
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.0556 ? "#FFFFFF" : "#111113";
}

export function darkenHex(hex: string, factor = 0.85): string {
  const [r, g, b] = parseHexRgb(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * factor))));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function isValidHex(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function applyAccentToRoot(config: AccentConfig): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement.style;

  if (config.preset === "ink") {
    root.removeProperty("--accent");
    root.removeProperty("--cta-bg");
    root.removeProperty("--cta-fg");
    root.removeProperty("--cta-hover");
    root.removeProperty("--brand-accent");
    return;
  }

  if (config.preset === "custom" && isValidHex(config.customHex)) {
    const hex = config.customHex.toUpperCase();
    const fg = getContrastForeground(hex);
    const hover = fg === "#111113" ? darkenHex(hex, 0.88) : darkenHex(hex, 0.85);
    root.setProperty("--accent", hex);
    root.setProperty("--cta-bg", hex);
    root.setProperty("--cta-fg", fg);
    root.setProperty("--cta-hover", hover);
    root.setProperty("--brand-accent", hex);
    return;
  }

  const preset = ACCENT_PRESETS.find((p) => p.id === config.preset);
  if (!preset) return;
  root.setProperty("--accent", `light-dark(${preset.light}, ${preset.dark})`);
  root.setProperty("--cta-bg", `light-dark(${preset.light}, ${preset.dark})`);
  root.setProperty("--cta-fg", `light-dark(${preset.lightFg}, ${preset.darkFg})`);
  root.setProperty("--cta-hover", `light-dark(${preset.lightHover}, ${preset.darkHover})`);
  root.setProperty("--brand-accent", `light-dark(${preset.lightMark}, ${preset.darkMark})`);
}
