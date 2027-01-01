export type WhiteboardToolType =
  | "select"
  | "hand"
  | "rect"
  | "ellipse"
  | "diamond"
  | "arrow"
  | "line"
  | "pen"
  | "text"
  | "eraser";

export type WhiteboardElementType = Exclude<WhiteboardToolType, "select" | "hand" | "eraser">;
export type StrokeStyle = "clean" | "sketch";
export type StrokeColorKey = "auto" | "slate" | "blue" | "emerald" | "amber" | "rose";
export type FillStyle = "none" | "tint";
export type StrokeWidth = 1.5 | 2.5 | 4;

export const MAX_BOARDS = 5;
export const MAX_BOARD_NAME_LENGTH = 20;

export interface WhiteboardBoard {
  id: string;
  name: string;
  elements: WhiteboardElement[];
}

export interface WhiteboardStore {
  version: 2;
  activeBoardId: string;
  boards: WhiteboardBoard[];
}

export function sanitizeBoardName(raw: string, fallback: string): string {
  const trimmed = raw.trim().slice(0, MAX_BOARD_NAME_LENGTH);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function migrateWhiteboardStorage(raw: unknown): WhiteboardStore {
  if (Array.isArray(raw)) {
    return {
      version: 2,
      activeBoardId: "board-1",
      boards: [{ id: "board-1", name: "บอร์ด 1", elements: raw as WhiteboardElement[] }],
    };
  }

  if (
    raw &&
    typeof raw === "object" &&
    "boards" in raw &&
    Array.isArray((raw as { boards?: unknown }).boards)
  ) {
    const candidate = raw as { activeBoardId?: unknown; boards: unknown[] };
    const boards: WhiteboardBoard[] = candidate.boards
      .slice(0, MAX_BOARDS)
      .filter((b): b is { id: string; name?: unknown; elements?: unknown } =>
        Boolean(b && typeof b === "object" && typeof (b as { id?: unknown }).id === "string")
      )
      .map((b, idx) => ({
        id: b.id,
        name: sanitizeBoardName(typeof b.name === "string" ? b.name : "", `บอร์ด ${idx + 1}`),
        elements: Array.isArray(b.elements) ? (b.elements as WhiteboardElement[]) : [],
      }));

    if (boards.length > 0) {
      const activeBoardId =
        typeof candidate.activeBoardId === "string" &&
        boards.some((b) => b.id === candidate.activeBoardId)
          ? candidate.activeBoardId
          : boards[0].id;
      return { version: 2, activeBoardId, boards };
    }
  }

  return {
    version: 2,
    activeBoardId: "board-1",
    boards: [{ id: "board-1", name: "บอร์ด 1", elements: [] }],
  };
}

export interface Point {
  x: number;
  y: number;
}

export interface WhiteboardElement {
  id: string;
  type: WhiteboardElementType;
  seed: number;
  x: number;
  y: number;
  w: number;
  h: number;
  points?: Point[];
  text?: string;
  strokeColor: StrokeColorKey;
  fillStyle: FillStyle;
  strokeWidth: StrokeWidth;
  roughness: StrokeStyle;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type HandleKey = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "start" | "end";

export interface HandleRect {
  key: HandleKey;
  x: number;
  y: number;
}

export const STROKE_COLORS: Array<{ key: StrokeColorKey; label: string; light: string; dark: string; lightFill: string; darkFill: string }> = [
  { key: "auto", label: "อัตโนมัติ", light: "#111113", dark: "#F3F4F6", lightFill: "rgba(17, 17, 19, 0.06)", darkFill: "rgba(243, 244, 246, 0.09)" },
  { key: "slate", label: "เทา", light: "#64748B", dark: "#94A3B8", lightFill: "rgba(100, 116, 139, 0.12)", darkFill: "rgba(148, 163, 184, 0.16)" },
  { key: "blue", label: "น้ำเงิน", light: "#1D4ED8", dark: "#60A5FA", lightFill: "rgba(29, 78, 216, 0.10)", darkFill: "rgba(96, 165, 250, 0.16)" },
  { key: "emerald", label: "เขียว", light: "#0F766E", dark: "#34D399", lightFill: "rgba(15, 118, 110, 0.10)", darkFill: "rgba(52, 211, 153, 0.16)" },
  { key: "amber", label: "เหลือง", light: "#B45309", dark: "#FBBF24", lightFill: "rgba(180, 83, 9, 0.10)", darkFill: "rgba(251, 191, 36, 0.16)" },
  { key: "rose", label: "แดง", light: "#BE123C", dark: "#FB7185", lightFill: "rgba(190, 18, 60, 0.10)", darkFill: "rgba(251, 113, 133, 0.16)" },
];

export function resolveStrokeHex(color: StrokeColorKey, isDark: boolean): string {
  const found = STROKE_COLORS.find((c) => c.key === color) ?? STROKE_COLORS[0];
  return isDark ? found.dark : found.light;
}

export function resolveFillHex(color: StrokeColorKey, isDark: boolean): string {
  const found = STROKE_COLORS.find((c) => c.key === color) ?? STROKE_COLORS[0];
  return isDark ? found.darkFill : found.lightFill;
}

export function normalizeRect(x: number, y: number, w: number, h: number): { x: number; y: number; w: number; h: number } {
  return {
    x: w < 0 ? x + w : x,
    y: h < 0 ? y + h : y,
    w: Math.abs(w),
    h: Math.abs(h),
  };
}

const DEFAULT_FONT_SIZE = 16;
const DEFAULT_LINE_HEIGHT = 22;

function estimateTextSize(text: string, fontSize = DEFAULT_FONT_SIZE): { w: number; h: number } {
  const lines = (text || " ").split("\n");
  let maxLen = 1;
  for (const line of lines) {
    // Thai chars average slightly narrower than wide latin M; ~0.58 * fontSize works reliably
    if (line.length > maxLen) maxLen = line.length;
  }
  return {
    w: Math.max(40, Math.round(maxLen * fontSize * 0.62) + 8),
    h: Math.max(DEFAULT_LINE_HEIGHT, lines.length * DEFAULT_LINE_HEIGHT),
  };
}

export function getElementBounds(el: WhiteboardElement): Bounds {
  if (el.type === "pen" && el.points && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      const px = el.x + p.x;
      const py = el.y + p.y;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    return { minX, minY, maxX, maxY };
  }

  if (el.type === "text") {
    const est = estimateTextSize(el.text ?? "");
    const w = Math.max(el.w || 0, est.w);
    const h = Math.max(el.h || 0, est.h);
    return { minX: el.x, minY: el.y, maxX: el.x + w, maxY: el.y + h };
  }

  const r = normalizeRect(el.x, el.y, el.w, el.h);
  return { minX: r.x, minY: r.y, maxX: r.x + r.w, maxY: r.y + r.h };
}

export function rectsIntersect(a: Bounds, b: Bounds): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

export function getContentBounds(elements: WhiteboardElement[]): Bounds | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getElementBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return { minX, minY, maxX, maxY };
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestElement(el: WhiteboardElement, px: number, py: number, tolerance = 8): boolean {
  if (el.type === "line" || el.type === "arrow") {
    return distToSegment(px, py, el.x, el.y, el.x + el.w, el.y + el.h) <= tolerance + el.strokeWidth;
  }

  if (el.type === "pen" && el.points && el.points.length > 0) {
    if (el.points.length === 1) {
      return Math.hypot(px - (el.x + el.points[0].x), py - (el.y + el.points[0].y)) <= tolerance + el.strokeWidth;
    }
    for (let i = 1; i < el.points.length; i++) {
      const a = el.points[i - 1];
      const b = el.points[i];
      if (distToSegment(px, py, el.x + a.x, el.y + a.y, el.x + b.x, el.y + b.y) <= tolerance + el.strokeWidth) {
        return true;
      }
    }
    return false;
  }

  const b = getElementBounds(el);
  if (el.type === "ellipse") {
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const rx = Math.max(4, (b.maxX - b.minX) / 2 + tolerance);
    const ry = Math.max(4, (b.maxY - b.minY) / 2 + tolerance);
    const norm = ((px - cx) * (px - cx)) / (rx * rx) + ((py - cy) * (py - cy)) / (ry * ry);
    return norm <= 1;
  }

  return px >= b.minX - tolerance && px <= b.maxX + tolerance && py >= b.minY - tolerance && py <= b.maxY + tolerance;
}

export function getElementHandles(el: WhiteboardElement): HandleRect[] {
  if (el.type === "line" || el.type === "arrow") {
    return [
      { key: "start", x: el.x, y: el.y },
      { key: "end", x: el.x + el.w, y: el.y + el.h },
    ];
  }
  if (el.type === "pen") return [];

  const b = getElementBounds(el);
  const mx = (b.minX + b.maxX) / 2;
  const my = (b.minY + b.maxY) / 2;
  return [
    { key: "nw", x: b.minX, y: b.minY },
    { key: "n", x: mx, y: b.minY },
    { key: "ne", x: b.maxX, y: b.minY },
    { key: "e", x: b.maxX, y: my },
    { key: "se", x: b.maxX, y: b.maxY },
    { key: "s", x: mx, y: b.maxY },
    { key: "sw", x: b.minX, y: b.maxY },
    { key: "w", x: b.minX, y: my },
  ];
}

// Deterministic mulberry32 PRNG so sketch strokes never flicker on redraw
function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sketchLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, rng: () => number, wobble = 1.6) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return;
  const amp = Math.min(wobble, len * 0.04);
  for (let pass = 0; pass < 2; pass++) {
    const jitter = () => (rng() - 0.5) * 2 * amp;
    const mx = (x1 + x2) / 2 + jitter();
    const my = (y1 + y2) / 2 + jitter();
    ctx.beginPath();
    ctx.moveTo(x1 + jitter() * 0.4, y1 + jitter() * 0.4);
    ctx.quadraticCurveTo(mx, my, x2 + jitter() * 0.4, y2 + jitter() * 0.4);
    ctx.stroke();
  }
}

function drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCenteredLabel(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, color: string, fontFamily: string) {
  if (!text.trim()) return;
  const lines = text.split("\n");
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `500 ${DEFAULT_FONT_SIZE}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const totalH = lines.length * DEFAULT_LINE_HEIGHT;
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, cy - totalH / 2 + DEFAULT_LINE_HEIGHT / 2 + i * DEFAULT_LINE_HEIGHT);
  });
  ctx.restore();
}

export function drawShapeEditHighlight(
  ctx: CanvasRenderingContext2D,
  el: WhiteboardElement,
  accentHex: string,
  zoom: number
): void {
  if (el.type !== "rect" && el.type !== "ellipse" && el.type !== "diamond") return;
  const r = normalizeRect(el.x, el.y, el.w, el.h);
  const pad = 5 / zoom;

  const traceContour = () => {
    if (el.type === "rect") {
      drawRoundedRectPath(ctx, r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, 8 + pad);
    } else if (el.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(
        r.x + r.w / 2,
        r.y + r.h / 2,
        Math.max(1, r.w / 2 + pad),
        Math.max(1, r.h / 2 + pad),
        0,
        0,
        Math.PI * 2
      );
    } else {
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      const hw = Math.max(1, r.w / 2);
      const hh = Math.max(1, r.h / 2);
      const hyp = Math.hypot(hw, hh);
      const ox = Math.min(pad * 2.5, pad * (hyp / hh));
      const oy = Math.min(pad * 2.5, pad * (hyp / hw));
      ctx.beginPath();
      ctx.moveTo(cx, cy - hh - oy);
      ctx.lineTo(cx + hw + ox, cy);
      ctx.lineTo(cx, cy + hh + oy);
      ctx.lineTo(cx - hw - ox, cy);
      ctx.closePath();
    }
  };

  ctx.save();
  ctx.strokeStyle = accentHex;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 4 / zoom;
  ctx.setLineDash([]);
  traceContour();
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.5 / zoom;
  ctx.setLineDash([5 / zoom, 4 / zoom]);
  traceContour();
  ctx.stroke();

  ctx.restore();
}

export function drawElementOnCanvas(
  ctx: CanvasRenderingContext2D,
  el: WhiteboardElement,
  isDark: boolean,
  fontFamily = "system-ui, sans-serif",
  hideText = false
): void {
  const stroke = resolveStrokeHex(el.strokeColor, isDark);
  const fill = el.fillStyle === "tint" ? resolveFillHex(el.strokeColor, isDark) : null;
  const isSketch = el.roughness === "sketch";
  const rng = makeRng(el.seed);

  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.fillStyle = stroke;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (el.type === "rect") {
    const r = normalizeRect(el.x, el.y, el.w, el.h);
    if (fill) {
      drawRoundedRectPath(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (isSketch) {
      sketchLine(ctx, r.x, r.y, r.x + r.w, r.y, rng);
      sketchLine(ctx, r.x + r.w, r.y, r.x + r.w, r.y + r.h, rng);
      sketchLine(ctx, r.x + r.w, r.y + r.h, r.x, r.y + r.h, rng);
      sketchLine(ctx, r.x, r.y + r.h, r.x, r.y, rng);
    } else {
      drawRoundedRectPath(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.stroke();
    }
    if (!hideText && el.text) {
      drawCenteredLabel(ctx, el.text, r.x + r.w / 2, r.y + r.h / 2, stroke, fontFamily);
    }
  } else if (el.type === "ellipse") {
    const r = normalizeRect(el.x, el.y, el.w, el.h);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const rx = r.w / 2;
    const ry = r.h / 2;
    if (fill) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (isSketch) {
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        const steps = 32;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const j = 1 + (rng() - 0.5) * 0.04;
          const px = cx + Math.cos(a) * rx * j;
          const py = cy + Math.sin(a) * ry * j;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!hideText && el.text) {
      drawCenteredLabel(ctx, el.text, cx, cy, stroke, fontFamily);
    }
  } else if (el.type === "diamond") {
    const r = normalizeRect(el.x, el.y, el.w, el.h);
    const pts: Point[] = [
      { x: r.x + r.w / 2, y: r.y },
      { x: r.x + r.w, y: r.y + r.h / 2 },
      { x: r.x + r.w / 2, y: r.y + r.h },
      { x: r.x, y: r.y + r.h / 2 },
    ];
    if (fill) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (isSketch) {
      for (let i = 0; i < 4; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % 4];
        sketchLine(ctx, a.x, a.y, b.x, b.y, rng);
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.stroke();
    }
    if (!hideText && el.text) {
      drawCenteredLabel(ctx, el.text, r.x + r.w / 2, r.y + r.h / 2, stroke, fontFamily);
    }
  } else if (el.type === "line" || el.type === "arrow") {
    const x1 = el.x;
    const y1 = el.y;
    const x2 = el.x + el.w;
    const y2 = el.y + el.h;
    if (isSketch) {
      sketchLine(ctx, x1, y1, x2, y2, rng);
    } else {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    if (el.type === "arrow" && Math.hypot(el.w, el.h) > 6) {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headLen = Math.max(11, el.strokeWidth * 4.5);
      const wing1x = x2 - headLen * Math.cos(angle - Math.PI / 6);
      const wing1y = y2 - headLen * Math.sin(angle - Math.PI / 6);
      const wing2x = x2 - headLen * Math.cos(angle + Math.PI / 6);
      const wing2y = y2 - headLen * Math.sin(angle + Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(wing1x, wing1y);
      ctx.lineTo(x2, y2);
      ctx.lineTo(wing2x, wing2y);
      ctx.stroke();
    }
  } else if (el.type === "pen" && el.points && el.points.length > 0) {
    ctx.beginPath();
    if (el.points.length === 1) {
      ctx.arc(el.x + el.points[0].x, el.y + el.points[0].y, el.strokeWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(el.x + el.points[0].x, el.y + el.points[0].y);
      for (let i = 1; i < el.points.length - 1; i++) {
        const p = el.points[i];
        const next = el.points[i + 1];
        const mx = el.x + (p.x + next.x) / 2;
        const my = el.y + (p.y + next.y) / 2;
        ctx.quadraticCurveTo(el.x + p.x, el.y + p.y, mx, my);
      }
      const last = el.points[el.points.length - 1];
      ctx.lineTo(el.x + last.x, el.y + last.y);
      ctx.stroke();
    }
  } else if (el.type === "text" && !hideText) {
    const lines = (el.text ?? "").split("\n");
    ctx.font = `500 ${DEFAULT_FONT_SIZE}px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((line, i) => {
      ctx.fillText(line, el.x, el.y + i * DEFAULT_LINE_HEIGHT);
    });
  }

  ctx.restore();
}

function escapeXml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderCenteredSvgLabel(text: string, cx: number, cy: number, color: string): string {
  const lines = text.split("\n");
  if (lines.length === 1) {
    return `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="${DEFAULT_FONT_SIZE}" fill="${color}">${escapeXml(lines[0])}</text>`;
  }
  const startY = cy - ((lines.length - 1) * DEFAULT_LINE_HEIGHT) / 2;
  const spans = lines
    .map((line, i) => `<tspan x="${cx}" y="${startY + i * DEFAULT_LINE_HEIGHT}">${escapeXml(line)}</tspan>`)
    .join("");
  return `<text text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="${DEFAULT_FONT_SIZE}" fill="${color}">${spans}</text>`;
}

export function exportWhiteboardSvg(
  elements: WhiteboardElement[],
  isDark: boolean,
  transparentBg = false
): string {
  const bounds = getContentBounds(elements);
  if (!bounds) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200"></svg>`;
  }
  const pad = 24;
  const vx = Math.floor(bounds.minX - pad);
  const vy = Math.floor(bounds.minY - pad);
  const vw = Math.ceil(bounds.maxX - bounds.minX + pad * 2);
  const vh = Math.ceil(bounds.maxY - bounds.minY + pad * 2);
  const bg = isDark ? "#141518" : "#FFFFFF";

  const nodes: string[] = [];
  if (!transparentBg) {
    nodes.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bg}" />`);
  }

  for (const el of elements) {
    const stroke = resolveStrokeHex(el.strokeColor, isDark);
    const fill = el.fillStyle === "tint" ? resolveFillHex(el.strokeColor, isDark) : "none";
    const sw = el.strokeWidth;

    if (el.type === "rect") {
      const r = normalizeRect(el.x, el.y, el.w, el.h);
      nodes.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`);
      if (el.text) {
        nodes.push(renderCenteredSvgLabel(el.text, r.x + r.w / 2, r.y + r.h / 2, stroke));
      }
    } else if (el.type === "ellipse") {
      const r = normalizeRect(el.x, el.y, el.w, el.h);
      nodes.push(`<ellipse cx="${r.x + r.w / 2}" cy="${r.y + r.h / 2}" rx="${r.w / 2}" ry="${r.h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`);
      if (el.text) {
        nodes.push(renderCenteredSvgLabel(el.text, r.x + r.w / 2, r.y + r.h / 2, stroke));
      }
    } else if (el.type === "diamond") {
      const r = normalizeRect(el.x, el.y, el.w, el.h);
      const pts = `${r.x + r.w / 2},${r.y} ${r.x + r.w},${r.y + r.h / 2} ${r.x + r.w / 2},${r.y + r.h} ${r.x},${r.y + r.h / 2}`;
      nodes.push(`<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" />`);
      if (el.text) {
        nodes.push(renderCenteredSvgLabel(el.text, r.x + r.w / 2, r.y + r.h / 2, stroke));
      }
    } else if (el.type === "line" || el.type === "arrow") {
      const x2 = el.x + el.w;
      const y2 = el.y + el.h;
      nodes.push(`<line x1="${el.x}" y1="${el.y}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />`);
      if (el.type === "arrow" && Math.hypot(el.w, el.h) > 6) {
        const angle = Math.atan2(el.h, el.w);
        const headLen = Math.max(11, sw * 4.5);
        const w1x = x2 - headLen * Math.cos(angle - Math.PI / 6);
        const w1y = y2 - headLen * Math.sin(angle - Math.PI / 6);
        const w2x = x2 - headLen * Math.cos(angle + Math.PI / 6);
        const w2y = y2 - headLen * Math.sin(angle + Math.PI / 6);
        nodes.push(`<polyline points="${w1x},${w1y} ${x2},${y2} ${w2x},${w2y}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`);
      }
    } else if (el.type === "pen" && el.points && el.points.length > 1) {
      const d = el.points
        .map((p, i) => `${i === 0 ? "M" : "L"}${(el.x + p.x).toFixed(1)},${(el.y + p.y).toFixed(1)}`)
        .join(" ");
      nodes.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`);
    } else if (el.type === "text" && el.text) {
      const lines = el.text.split("\n");
      lines.forEach((line, i) => {
        nodes.push(`<text x="${el.x}" y="${el.y + 14 + i * DEFAULT_LINE_HEIGHT}" font-family="sans-serif" font-size="${DEFAULT_FONT_SIZE}" fill="${stroke}">${escapeXml(line)}</text>`);
      });
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">\n  ${nodes.join("\n  ")}\n</svg>`;
}
