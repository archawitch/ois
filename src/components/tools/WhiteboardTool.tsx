"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  MousePointer2,
  Hand,
  Square,
  Circle,
  Diamond,
  ArrowRight,
  Minus,
  Pencil,
  Type,
  Eraser,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2,
  Grid3x3,
  Plus,
} from "lucide-react";
import { downloadBlob, downloadText, readStorage, writeStorage } from "@/lib/storage";
import { ACCENT_PRESETS } from "@/lib/accent";
import { useProfile } from "@/lib/profile";
import {
  MAX_BOARDS,
  MAX_BOARD_NAME_LENGTH,
  STROKE_COLORS,
  drawElementOnCanvas,
  drawShapeEditHighlight,
  exportWhiteboardSvg,
  getContentBounds,
  getElementBounds,
  getElementHandles,
  hitTestElement,
  migrateWhiteboardStorage,
  rectsIntersect,
  resolveStrokeHex,
  sanitizeBoardName,
  type Bounds,
  type FillStyle,
  type HandleKey,
  type StrokeColorKey,
  type StrokeStyle,
  type StrokeWidth,
  type WhiteboardBoard,
  type WhiteboardElement,
  type WhiteboardElementType,
  type WhiteboardStore,
  type WhiteboardToolType,
} from "@/lib/whiteboard";

const STORAGE_KEY = "whiteboard";
const MAX_HISTORY = 50;

const TOOL_BUTTONS: Array<{ id: WhiteboardToolType; label: string; keyHint: string; icon: React.ReactNode }> = [
  { id: "select", label: "เลือก", keyHint: "V", icon: <MousePointer2 className="w-4 h-4" /> },
  { id: "hand", label: "เลื่อนกระดาน", keyHint: "H", icon: <Hand className="w-4 h-4" /> },
  { id: "rect", label: "สี่เหลี่ยม", keyHint: "R", icon: <Square className="w-4 h-4" /> },
  { id: "ellipse", label: "วงกลม", keyHint: "O", icon: <Circle className="w-4 h-4" /> },
  { id: "diamond", label: "ข้าวหลามตัด", keyHint: "D", icon: <Diamond className="w-4 h-4" /> },
  { id: "arrow", label: "ลูกศร", keyHint: "A", icon: <ArrowRight className="w-4 h-4" /> },
  { id: "line", label: "เส้นตรง", keyHint: "L", icon: <Minus className="w-4 h-4" /> },
  { id: "pen", label: "ปากกา", keyHint: "P", icon: <Pencil className="w-4 h-4" /> },
  { id: "text", label: "ข้อความ", keyHint: "T", icon: <Type className="w-4 h-4" /> },
  { id: "eraser", label: "ยางลบ", keyHint: "E", icon: <Eraser className="w-4 h-4" /> },
];

const SHORTCUT_MAP: Record<string, WhiteboardToolType> = {
  v: "select",
  h: "hand",
  r: "rect",
  o: "ellipse",
  d: "diamond",
  a: "arrow",
  l: "line",
  p: "pen",
  t: "text",
  e: "eraser",
};

const WIDTH_OPTIONS: Array<{ value: StrokeWidth; label: string }> = [
  { value: 1.5, label: "บาง" },
  { value: 2.5, label: "กลาง" },
  { value: 4, label: "หนา" },
];

const FILL_OPTIONS: Array<{ value: FillStyle; label: string }> = [
  { value: "none", label: "ไม่เติมสี" },
  { value: "tint", label: "เติมสี" },
];

const ROUGHNESS_OPTIONS: Array<{ value: StrokeStyle; label: string }> = [
  { value: "clean", label: "เรียบ" },
  { value: "sketch", label: "สเก็ตช์" },
];

type DragAction =
  | { kind: "pan"; startClientX: number; startClientY: number; origX: number; origY: number }
  | { kind: "draw"; draftId: string; startX: number; startY: number }
  | {
      kind: "move";
      startX: number;
      startY: number;
      origPositions: Record<string, { x: number; y: number }>;
      moved: boolean;
      pushedHistory: boolean;
      clickTargetId?: string;
      shouldCollapseOnClick?: boolean;
    }
  | { kind: "resize"; id: string; handle: HandleKey; orig: WhiteboardElement }
  | { kind: "marquee"; startX: number; startY: number; baseSelection: string[] }
  | { kind: "erase"; erasedAny: boolean };

interface EditingState {
  id: string;
  text: string;
  screenX: number;
  screenY: number;
  width: number;
  height: number;
  isShapeLabel: boolean;
  isNewText: boolean;
  colorHex: string;
}

function makeId(): string {
  return `el-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

function cloneElements(list: WhiteboardElement[]): WhiteboardElement[] {
  return list.map((el) => ({
    ...el,
    points: el.points ? el.points.map((p) => ({ ...p })) : undefined,
  }));
}

function detectDarkMode(): boolean {
  if (typeof document === "undefined") return false;
  const meta = document.querySelector('meta[name="color-scheme"]')?.getAttribute("content");
  if (meta === "dark") return true;
  if (meta === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function WhiteboardTool() {
  const { accent } = useProfile();
  const [boards, setBoards] = useState<WhiteboardBoard[]>([
    { id: "board-1", name: "บอร์ด 1", elements: [] },
  ]);
  const [activeBoardId, setActiveBoardId] = useState("board-1");
  const [renamingBoard, setRenamingBoard] = useState(false);
  const [boardNameDraft, setBoardNameDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [tool, setTool] = useState<WhiteboardToolType>("select");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const activeBoard = boards.find((b) => b.id === activeBoardId) ?? boards[0];
  const elements = activeBoard.elements;

  const activeBoardIdRef = useRef(activeBoard.id);
  activeBoardIdRef.current = activeBoard.id;

  const setElements = useCallback(
    (updater: WhiteboardElement[] | ((prev: WhiteboardElement[]) => WhiteboardElement[])) => {
      const targetId = activeBoardIdRef.current;
      setBoards((prevBoards) =>
        prevBoards.map((board) => {
          if (board.id !== targetId) return board;
          const nextElements =
            typeof updater === "function" ? updater(board.elements) : updater;
          return { ...board, elements: nextElements };
        })
      );
    },
    []
  );

  const [strokeColor, setStrokeColor] = useState<StrokeColorKey>("auto");
  const [fillStyle, setFillStyle] = useState<FillStyle>("none");
  const [strokeWidth, setStrokeWidth] = useState<StrokeWidth>(2.5);
  const [roughness, setRoughness] = useState<StrokeStyle>("sketch");
  const [showGrid, setShowGrid] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied">("idle");
  const [importError, setImportError] = useState<string | null>(null);

  const [camera, setCamera] = useState({ x: 0, y: 0, zoom: 1 });
  const [isDark, setIsDark] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [editing, setEditing] = useState<EditingState | null>(null);

  const [historyTick, setHistoryTick] = useState(0);
  const pastRef = useRef<WhiteboardElement[][]>([]);
  const futureRef = useRef<WhiteboardElement[][]>([]);
  const elementsRef = useRef<WhiteboardElement[]>([]);
  const selectedIdsRef = useRef<string[]>([]);
  const cameraRef = useRef(camera);
  const dragRef = useRef<DragAction | null>(null);
  const draftRef = useRef<WhiteboardElement | null>(null);
  const marqueeRef = useRef<Bounds | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fontFamilyRef = useRef("system-ui, sans-serif");
  const viewportSizeRef = useRef({ w: 800, h: 560 });

  elementsRef.current = elements;
  selectedIdsRef.current = selectedIds;
  cameraRef.current = camera;

  // Hydrate boards from localStorage (migrates legacy single-board arrays automatically)
  useEffect(() => {
    const store = migrateWhiteboardStorage(readStorage<unknown>(STORAGE_KEY, null));
    setBoards(store.boards);
    setActiveBoardId(store.activeBoardId);
    setHydrated(true);
    setIsDark(detectDarkMode());
    fontFamilyRef.current = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    void document.fonts.ready.then(() => {
      fontFamilyRef.current = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
      drawRef.current();
    });
  }, []);

  // Watch color-scheme changes (<meta> + OS preference)
  useEffect(() => {
    const update = () => setIsDark(detectDarkMode());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", update);
    const meta = document.querySelector('meta[name="color-scheme"]');
    const observer = new MutationObserver(update);
    if (meta) observer.observe(meta, { attributes: true, attributeFilter: ["content"] });
    return () => {
      mq.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  // Persist boards store
  useEffect(() => {
    if (!hydrated) return;
    const store: WhiteboardStore = { version: 2, activeBoardId, boards };
    writeStorage(STORAGE_KEY, store);
  }, [boards, activeBoardId, hydrated]);

  const pushHistory = useCallback((snapshot: WhiteboardElement[]) => {
    pastRef.current.push(cloneElements(snapshot));
    if (pastRef.current.length > MAX_HISTORY) pastRef.current.shift();
    futureRef.current = [];
    setHistoryTick((n) => n + 1);
  }, []);

  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const cam = cameraRef.current;
    return {
      x: (clientX - rect.left - cam.x) / cam.zoom,
      y: (clientY - rect.top - cam.y) / cam.zoom,
    };
  }, []);

  const resolveAccentHex = useCallback(() => {
    const preset = ACCENT_PRESETS.find((p) => p.id === accent.preset);
    if (accent.preset === "custom") return accent.customHex;
    if (preset) return isDark ? preset.dark : preset.light;
    return isDark ? "#F3F4F6" : "#111113";
  }, [accent, isDark]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = viewportSizeRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!hydrated) return;
    ctx.fillStyle = isDark ? "#141518" : "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    // Subtle dot grid (functional whiteboard tool grid)
    if (showGrid) {
      const step = 24 * camera.zoom;
      if (step >= 10) {
        const ox = ((camera.x % step) + step) % step;
        const oy = ((camera.y % step) + step) % step;
        ctx.fillStyle = isDark ? "rgba(243,244,246,0.12)" : "rgba(17,17,19,0.10)";
        for (let x = ox; x < w; x += step) {
          for (let y = oy; y < h; y += step) {
            ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
          }
        }
      }
    }

    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);

    const list = elementsRef.current;
    const accentHex = resolveAccentHex();

    for (const el of list) {
      drawElementOnCanvas(ctx, el, isDark, fontFamilyRef.current, editing?.id === el.id);
    }
    if (draftRef.current) {
      drawElementOnCanvas(ctx, draftRef.current, isDark, fontFamilyRef.current);
    }

    // Highlight the parent shape contour while editing its label (borderless inline editor)
    if (editing?.isShapeLabel) {
      const editingEl = list.find((e) => e.id === editing.id);
      if (editingEl) {
        drawShapeEditHighlight(ctx, editingEl, accentHex, camera.zoom);
      }
    }

    // Draw selection box(es) & resize handles using resolved concrete hex (never raw light-dark())
    const selList = selectedIds.length > 0 ? list.filter((e) => selectedIds.includes(e.id)) : [];
    if (selList.length > 0 && !editing) {
      ctx.save();
      ctx.strokeStyle = accentHex;
      ctx.fillStyle = isDark ? "#141518" : "#FFFFFF";
      const pad = 6 / camera.zoom;

      if (selList.length === 1) {
        const sel = selList[0];
        ctx.lineWidth = 1.25 / camera.zoom;
        if (sel.type !== "line" && sel.type !== "arrow") {
          const b = getElementBounds(sel);
          ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
          ctx.strokeRect(b.minX - pad, b.minY - pad, b.maxX - b.minX + pad * 2, b.maxY - b.minY + pad * 2);
          ctx.setLineDash([]);
        }
        const handles = getElementHandles(sel);
        const hs = 8 / camera.zoom;
        for (const hd of handles) {
          ctx.fillRect(hd.x - hs / 2, hd.y - hs / 2, hs, hs);
          ctx.strokeRect(hd.x - hs / 2, hd.y - hs / 2, hs, hs);
        }
      } else {
        // Multi-select: dashed focus outline around each selected element only (no outer group box)
        const itemPad = 5 / camera.zoom;
        ctx.lineWidth = 1.25 / camera.zoom;
        ctx.globalAlpha = 1;
        ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
        for (const sel of selList) {
          const b = getElementBounds(sel);
          ctx.strokeRect(
            b.minX - itemPad,
            b.minY - itemPad,
            b.maxX - b.minX + itemPad * 2,
            b.maxY - b.minY + itemPad * 2
          );
        }
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Draw marquee selection rectangle
    if (marqueeRef.current) {
      const m = marqueeRef.current;
      const mw = m.maxX - m.minX;
      const mh = m.maxY - m.minY;
      ctx.save();
      ctx.fillStyle = accentHex;
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = 0.08;
      ctx.fillRect(m.minX, m.minY, mw, mh);
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1 / camera.zoom;
      ctx.strokeRect(m.minX, m.minY, mw, mh);
      ctx.restore();
    }

    ctx.restore();
  }, [camera, isDark, showGrid, selectedIds, editing, hydrated, resolveAccentHex]);

  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    draw();
  }, [draw, elements]);

  // Keep canvas crisp on resize / fullscreen toggle
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      viewportSizeRef.current = {
        w: Math.max(100, Math.floor(entry.contentRect.width)),
        h: Math.max(100, Math.floor(entry.contentRect.height)),
      };
      drawRef.current();
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [fullscreen]);

  const handleUndo = useCallback(() => {
    if (pastRef.current.length === 0) return;
    const prev = pastRef.current.pop()!;
    futureRef.current.push(cloneElements(elementsRef.current));
    setElements(prev);
    setSelectedIds([]);
    setHistoryTick((n) => n + 1);
  }, [setElements]);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const next = futureRef.current.pop()!;
    pastRef.current.push(cloneElements(elementsRef.current));
    setElements(next);
    setSelectedIds([]);
    setHistoryTick((n) => n + 1);
  }, [setElements]);

  const deleteSelected = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    pushHistory(elementsRef.current);
    setElements((prev) => prev.filter((e) => !idSet.has(e.id)));
    setSelectedIds([]);
  }, [pushHistory, setElements]);

  const duplicateSelected = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const targets = elementsRef.current.filter((e) => idSet.has(e.id));
    if (targets.length === 0) return;
    pushHistory(elementsRef.current);
    const copies: WhiteboardElement[] = targets.map((found) => ({
      ...found,
      id: makeId(),
      seed: makeSeed(),
      x: found.x + 20,
      y: found.y + 20,
      points: found.points ? found.points.map((p) => ({ ...p })) : undefined,
    }));
    setElements((prev) => [...prev, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
  }, [pushHistory, setElements]);

  const openEditorForElement = useCallback(
    (el: WhiteboardElement, isNewText = false) => {
      const b = getElementBounds(el);
      const isShapeLabel = el.type === "rect" || el.type === "ellipse" || el.type === "diamond";
      const x = isShapeLabel ? b.minX * camera.zoom + camera.x : el.x * camera.zoom + camera.x;
      const y = isShapeLabel ? b.minY * camera.zoom + camera.y : el.y * camera.zoom + camera.y;
      const w = Math.max(120, (b.maxX - b.minX) * camera.zoom);
      const h = Math.max(36, (b.maxY - b.minY) * camera.zoom);
      setEditing({
        id: el.id,
        text: el.text ?? "",
        screenX: x,
        screenY: y,
        width: w,
        height: h,
        isShapeLabel,
        isNewText,
        colorHex: resolveStrokeHex(el.strokeColor, isDark),
      });
      setSelectedIds([el.id]);
      setTimeout(() => {
        textareaRef.current?.focus();
        textareaRef.current?.select();
      }, 0);
    },
    [camera, isDark]
  );

  // Auto-fit borderless inline textarea height to content
  const isEditing = Boolean(editing);
  const editingId = editing?.id;
  const editingText = editing?.text;
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta || !isEditing) return;
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight}px`;
  }, [isEditing, editingId, editingText, camera.zoom]);

  const commitEditing = useCallback(
    (cancel = false) => {
      if (!editing) return;
      if (!cancel) {
        const current = elementsRef.current.find((e) => e.id === editing.id);
        if (current) {
          const trimmed = editing.text.replace(/\s+$/g, "");
          if (current.type === "text" && !trimmed) {
            setElements((prev) => prev.filter((e) => e.id !== editing.id));
            setSelectedIds([]);
          } else if (trimmed !== (current.text ?? "")) {
            pushHistory(
              editing.isNewText
                ? elementsRef.current.filter((e) => e.id !== editing.id)
                : elementsRef.current
            );
            setElements((prev) =>
              prev.map((e) => (e.id === editing.id ? { ...e, text: trimmed } : e))
            );
          }
        }
      }
      setEditing(null);
    },
    [editing, pushHistory, setElements]
  );

  const commitEditingRef = useRef(commitEditing);
  commitEditingRef.current = commitEditing;

  // Sync style bar changes to all selected elements
  const updateSelectedStyle = (patch: Partial<Pick<WhiteboardElement, "strokeColor" | "fillStyle" | "strokeWidth" | "roughness">>) => {
    if (patch.strokeColor !== undefined) setStrokeColor(patch.strokeColor);
    if (patch.fillStyle !== undefined) setFillStyle(patch.fillStyle);
    if (patch.strokeWidth !== undefined) setStrokeWidth(patch.strokeWidth);
    if (patch.roughness !== undefined) setRoughness(patch.roughness);

    const ids = selectedIdsRef.current;
    if (ids.length > 0) {
      const idSet = new Set(ids);
      pushHistory(elementsRef.current);
      setElements((prev) => prev.map((e) => (idSet.has(e.id) ? { ...e, ...patch } : e)));
    }
  };

  // Sync local style pickers when selecting element(s)
  useEffect(() => {
    if (selectedIds.length === 0) return;
    const found = elementsRef.current.find((e) => e.id === selectedIds[0]);
    if (!found) return;
    setStrokeColor(found.strokeColor);
    setFillStyle(found.fillStyle);
    setStrokeWidth(found.strokeWidth);
    setRoughness(found.roughness);
  }, [selectedIds]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]") || renamingBoard) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);

      if (e.key === "Escape") {
        if (editing) {
          commitEditing(false);
        } else if (fullscreen) {
          setFullscreen(false);
        } else {
          setSelectedIds([]);
          setTool("select");
        }
        return;
      }

      if (isTyping) return;

      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const lower = e.key.toLowerCase();

      if (mod && lower === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && lower === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && lower === "a") {
        e.preventDefault();
        setSelectedIds(elementsRef.current.map((el) => el.id));
        setTool("select");
        return;
      }
      if (mod && lower === "d" && selectedIdsRef.current.length > 0) {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedIdsRef.current.length > 0) {
        e.preventDefault();
        deleteSelected();
        return;
      }

      if (!mod && !e.altKey && SHORTCUT_MAP[lower]) {
        e.preventDefault();
        setTool(SHORTCUT_MAP[lower]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [editing, fullscreen, renamingBoard, handleUndo, handleRedo, duplicateSelected, deleteSelected, commitEditing]);

  // Wheel zoom/pan
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      commitEditingRef.current(false);
      if (e.ctrlKey || e.metaKey) {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        setCamera((prev) => {
          const factor = e.deltaY < 0 ? 1.1 : 0.9;
          const nextZoom = Math.max(0.25, Math.min(4, prev.zoom * factor));
          return {
            zoom: nextZoom,
            x: mx - ((mx - prev.x) / prev.zoom) * nextZoom,
            y: my - ((my - prev.y) / prev.zoom) * nextZoom,
          };
        });
      } else {
        setCamera((prev) => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  const findTopElementAt = (wx: number, wy: number): WhiteboardElement | null => {
    const list = elementsRef.current;
    const tol = 8 / cameraRef.current.zoom;
    for (let i = list.length - 1; i >= 0; i--) {
      if (hitTestElement(list[i], wx, wy, tol)) return list[i];
    }
    return null;
  };

  const findHandleAt = (el: WhiteboardElement, wx: number, wy: number): HandleKey | null => {
    const isCoarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
    const tol = (isCoarse ? 14 : 9) / cameraRef.current.zoom;
    for (const h of getElementHandles(el)) {
      if (Math.abs(wx - h.x) <= tol && Math.abs(wy - h.y) <= tol) {
        return h.key;
      }
    }
    return null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editing) {
      commitEditing(false);
    }
    const world = screenToWorld(e.clientX, e.clientY);

    // Pan with middle mouse, Hand tool, or Space
    if (e.button === 1 || tool === "hand" || spacePressed) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        kind: "pan",
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: camera.x,
        origY: camera.y,
      };
      return;
    }

    if (tool === "eraser") {
      e.currentTarget.setPointerCapture(e.pointerId);
      const hit = findTopElementAt(world.x, world.y);
      dragRef.current = { kind: "erase", erasedAny: Boolean(hit) };
      if (hit) {
        pushHistory(elementsRef.current);
        setElements((prev) => prev.filter((x) => x.id !== hit.id));
        setSelectedIds((prev) => prev.filter((id) => id !== hit.id));
      }
      return;
    }

    if (tool === "text") {
      const id = makeId();
      const newEl: WhiteboardElement = {
        id,
        type: "text",
        seed: makeSeed(),
        x: world.x,
        y: world.y,
        w: 140,
        h: 28,
        text: "",
        strokeColor,
        fillStyle: "none",
        strokeWidth,
        roughness,
      };
      setElements((prev) => [...prev, newEl]);
      setTool("select");
      openEditorForElement(newEl, true);
      return;
    }

    if (tool === "select") {
      const currentSelected = selectedIdsRef.current;
      // Resize handles only when a single element is selected
      if (currentSelected.length === 1) {
        const sel = elementsRef.current.find((x) => x.id === currentSelected[0]);
        if (sel) {
          const hk = findHandleAt(sel, world.x, world.y);
          if (hk) {
            e.currentTarget.setPointerCapture(e.pointerId);
            pushHistory(elementsRef.current);
            dragRef.current = { kind: "resize", id: sel.id, handle: hk, orig: { ...sel } };
            return;
          }
        }
      }

      const hit = findTopElementAt(world.x, world.y);
      if (e.shiftKey && hit) {
        setSelectedIds((prev) =>
          prev.includes(hit.id) ? prev.filter((id) => id !== hit.id) : [...prev, hit.id]
        );
        return;
      }

      const buildOrigPositions = (ids: string[]) => {
        const idSet = new Set(ids);
        const origPositions: Record<string, { x: number; y: number }> = {};
        for (const el of elementsRef.current) {
          if (idSet.has(el.id)) origPositions[el.id] = { x: el.x, y: el.y };
        }
        return origPositions;
      };

      if (hit && currentSelected.includes(hit.id)) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
          kind: "move",
          startX: world.x,
          startY: world.y,
          origPositions: buildOrigPositions(currentSelected),
          moved: false,
          pushedHistory: false,
          clickTargetId: hit.id,
          shouldCollapseOnClick: currentSelected.length > 1,
        };
        return;
      }

      if (hit) {
        e.currentTarget.setPointerCapture(e.pointerId);
        setSelectedIds([hit.id]);
        dragRef.current = {
          kind: "move",
          startX: world.x,
          startY: world.y,
          origPositions: { [hit.id]: { x: hit.x, y: hit.y } },
          moved: false,
          pushedHistory: false,
        };
        return;
      }

      // Empty canvas drag in select mode starts marquee selection
      e.currentTarget.setPointerCapture(e.pointerId);
      const baseSelection = e.shiftKey ? [...currentSelected] : [];
      if (!e.shiftKey) setSelectedIds([]);
      marqueeRef.current = { minX: world.x, minY: world.y, maxX: world.x, maxY: world.y };
      dragRef.current = {
        kind: "marquee",
        startX: world.x,
        startY: world.y,
        baseSelection,
      };
      draw();
      return;
    }

    // Drawing tools (rect, ellipse, diamond, arrow, line, pen)
    e.currentTarget.setPointerCapture(e.pointerId);
    const id = makeId();
    const draft: WhiteboardElement = {
      id,
      type: tool as WhiteboardElementType,
      seed: makeSeed(),
      x: world.x,
      y: world.y,
      w: 0,
      h: 0,
      points: tool === "pen" ? [{ x: 0, y: 0 }] : undefined,
      strokeColor,
      fillStyle: tool === "rect" || tool === "ellipse" || tool === "diamond" ? fillStyle : "none",
      strokeWidth,
      roughness,
    };
    draftRef.current = draft;
    dragRef.current = { kind: "draw", draftId: id, startX: world.x, startY: world.y };
    draw();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === "pan") {
      setCamera((prev) => ({
        ...prev,
        x: drag.origX + (e.clientX - drag.startClientX),
        y: drag.origY + (e.clientY - drag.startClientY),
      }));
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);

    if (drag.kind === "erase") {
      const hit = findTopElementAt(world.x, world.y);
      if (hit) {
        if (!drag.erasedAny) {
          pushHistory(elementsRef.current);
          drag.erasedAny = true;
        }
        setElements((prev) => prev.filter((x) => x.id !== hit.id));
        setSelectedIds((prev) => prev.filter((id) => id !== hit.id));
      }
      return;
    }

    if (drag.kind === "marquee") {
      const mBounds: Bounds = {
        minX: Math.min(drag.startX, world.x),
        minY: Math.min(drag.startY, world.y),
        maxX: Math.max(drag.startX, world.x),
        maxY: Math.max(drag.startY, world.y),
      };
      marqueeRef.current = mBounds;
      const hits = elementsRef.current
        .filter((el) => rectsIntersect(getElementBounds(el), mBounds))
        .map((el) => el.id);
      const next = Array.from(new Set([...drag.baseSelection, ...hits]));
      const prev = selectedIdsRef.current;
      if (next.length !== prev.length || next.some((id, idx) => id !== prev[idx])) {
        setSelectedIds(next);
      }
      draw();
      return;
    }

    if (drag.kind === "move") {
      const dx = world.x - drag.startX;
      const dy = world.y - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < 1) return;
      if (!drag.pushedHistory) {
        pushHistory(elementsRef.current);
        drag.pushedHistory = true;
      }
      drag.moved = true;
      setElements((prev) =>
        prev.map((el) => {
          const orig = drag.origPositions[el.id];
          return orig ? { ...el, x: orig.x + dx, y: orig.y + dy } : el;
        })
      );
      return;
    }

    if (drag.kind === "resize") {
      const o = drag.orig;
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== drag.id) return el;
          if (drag.handle === "start") {
            return { ...el, x: world.x, y: world.y, w: o.x + o.w - world.x, h: o.y + o.h - world.y };
          }
          if (drag.handle === "end") {
            return { ...el, w: world.x - o.x, h: world.y - o.y };
          }
          let left = o.w < 0 ? o.x + o.w : o.x;
          let top = o.h < 0 ? o.y + o.h : o.y;
          let right = o.w < 0 ? o.x : o.x + o.w;
          let bottom = o.h < 0 ? o.y : o.y + o.h;
          if (drag.handle.includes("w")) left = world.x;
          if (drag.handle.includes("e")) right = world.x;
          if (drag.handle.includes("n")) top = world.y;
          if (drag.handle.includes("s")) bottom = world.y;
          return { ...el, x: left, y: top, w: right - left, h: bottom - top };
        })
      );
      return;
    }

    if (drag.kind === "draw" && draftRef.current) {
      const d = draftRef.current;
      if (d.type === "pen" && d.points) {
        const last = d.points[d.points.length - 1];
        const rx = world.x - d.x;
        const ry = world.y - d.y;
        if (Math.hypot(rx - last.x, ry - last.y) >= 2) {
          d.points.push({ x: rx, y: ry });
        }
      } else {
        let dx = world.x - drag.startX;
        let dy = world.y - drag.startY;
        if (e.shiftKey && (d.type === "rect" || d.type === "ellipse" || d.type === "diamond")) {
          const s = Math.max(Math.abs(dx), Math.abs(dy));
          dx = dx < 0 ? -s : s;
          dy = dy < 0 ? -s : s;
        }
        d.w = dx;
        d.h = dy;
      }
      draw();
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (drag.kind === "marquee") {
      marqueeRef.current = null;
      draw();
      dragRef.current = null;
      return;
    }

    if (drag.kind === "move") {
      if (drag.shouldCollapseOnClick && !drag.moved && drag.clickTargetId) {
        setSelectedIds([drag.clickTargetId]);
      }
      dragRef.current = null;
      return;
    }

    if (drag.kind === "draw" && draftRef.current) {
      const finished = draftRef.current;
      draftRef.current = null;
      const isTiny =
        finished.type === "pen"
          ? false
          : Math.hypot(finished.w, finished.h) < 6;
      if (!isTiny) {
        pushHistory(elementsRef.current);
        setElements((prev) => [...prev, finished]);
        setSelectedIds([finished.id]);
        if (finished.type !== "pen") {
          setTool("select");
        }
      } else {
        draw();
      }
    }

    dragRef.current = null;
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    const hit = findTopElementAt(world.x, world.y);
    if (hit && (hit.type === "text" || hit.type === "rect" || hit.type === "ellipse" || hit.type === "diamond")) {
      openEditorForElement(hit);
    } else if (!hit) {
      const id = makeId();
      const newEl: WhiteboardElement = {
        id,
        type: "text",
        seed: makeSeed(),
        x: world.x,
        y: world.y,
        w: 140,
        h: 28,
        text: "",
        strokeColor,
        fillStyle: "none",
        strokeWidth,
        roughness,
      };
      setElements((prev) => [...prev, newEl]);
      openEditorForElement(newEl, true);
    }
  };

  const fitToView = () => {
    const bounds = getContentBounds(elements);
    if (!bounds) {
      setCamera({ x: 0, y: 0, zoom: 1 });
      return;
    }
    const { w, h } = viewportSizeRef.current;
    const pad = 48;
    const bw = Math.max(1, bounds.maxX - bounds.minX);
    const bh = Math.max(1, bounds.maxY - bounds.minY);
    const zoom = Math.max(0.25, Math.min(2, Math.min((w - pad * 2) / bw, (h - pad * 2) / bh)));
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    setCamera({ x: w / 2 - cx * zoom, y: h / 2 - cy * zoom, zoom });
  };

  const renderExportBlob = async (scale = 2): Promise<Blob | null> => {
    const bounds = getContentBounds(elements);
    if (!bounds) return null;
    await document.fonts.ready;
    const pad = 24;
    const cw = Math.ceil((bounds.maxX - bounds.minX + pad * 2) * scale);
    const ch = Math.ceil((bounds.maxY - bounds.minY + pad * 2) * scale);
    const off = document.createElement("canvas");
    off.width = Math.max(1, cw);
    off.height = Math.max(1, ch);
    const ctx = off.getContext("2d");
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.fillStyle = isDark ? "#141518" : "#FFFFFF";
    ctx.fillRect(0, 0, cw / scale, ch / scale);
    ctx.translate(-(bounds.minX - pad), -(bounds.minY - pad));
    for (const el of elements) {
      drawElementOnCanvas(ctx, el, isDark, fontFamilyRef.current);
    }
    return new Promise((resolve) => off.toBlob(resolve, "image/png"));
  };

  const handleCopyPng = async () => {
    const blob = await renderExportBlob(2);
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopyStatus("copied");
      setTimeout(() => setCopyStatus("idle"), 1500);
    } catch {
      downloadBlob(blob, "whiteboard.png");
    }
  };

  const handleDownloadPng = async () => {
    const blob = await renderExportBlob(2);
    if (blob) downloadBlob(blob, "whiteboard.png");
  };

  const handleDownloadSvg = () => {
    if (elements.length === 0) return;
    downloadText(exportWhiteboardSvg(elements, isDark, false), "whiteboard.svg", "image/svg+xml");
  };

  const handleExportJson = () => {
    downloadText(JSON.stringify({ app: "ohisasjetmam-whiteboard", version: 1, elements }, null, 2), "whiteboard.json", "application/json");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const parsed = JSON.parse(await file.text()) as { elements?: WhiteboardElement[] };
      if (!Array.isArray(parsed.elements)) throw new Error("ไฟล์ไม่ถูกต้อง");
      pushHistory(elementsRef.current);
      setElements(parsed.elements);
      setSelectedIds([]);
    } catch {
      setImportError("ไฟล์ JSON ไม่ถูกต้องหรือไม่มีข้อมูลกระดาน");
    } finally {
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };

  const resetBoardTransientState = () => {
    setSelectedIds([]);
    setConfirmClear(false);
    setRenamingBoard(false);
    pastRef.current = [];
    futureRef.current = [];
    setHistoryTick((n) => n + 1);
  };

  const handleSwitchBoard = (nextId: string) => {
    if (nextId === activeBoard.id) return;
    if (editing) commitEditing(false);
    setActiveBoardId(nextId);
    resetBoardTransientState();
  };

  const handleAddBoard = () => {
    if (boards.length >= MAX_BOARDS) return;
    if (editing) commitEditing(false);
    const used = new Set(boards.map((b) => b.name));
    let n = 1;
    while (used.has(`บอร์ด ${n}`) && n <= MAX_BOARDS + 1) n++;
    const nextId = `board-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const nextBoard: WhiteboardBoard = {
      id: nextId,
      name: `บอร์ด ${n}`,
      elements: [],
    };
    setBoards((prev) => [...prev, nextBoard]);
    setActiveBoardId(nextId);
    resetBoardTransientState();
  };

  const startRenameBoard = () => {
    setBoardNameDraft(activeBoard.name);
    setRenamingBoard(true);
  };

  const commitRenameBoard = (cancel = false) => {
    if (!cancel) {
      const nextName = sanitizeBoardName(boardNameDraft, activeBoard.name);
      setBoards((prev) =>
        prev.map((b) => (b.id === activeBoard.id ? { ...b, name: nextName } : b))
      );
    }
    setRenamingBoard(false);
  };

  const handleClear = () => {
    if (editing) commitEditing(false);
    if (boards.length > 1) {
      const idx = boards.findIndex((b) => b.id === activeBoard.id);
      const remaining = boards.filter((b) => b.id !== activeBoard.id);
      const fallback = remaining[Math.min(idx, remaining.length - 1)] ?? remaining[0];
      setBoards(remaining);
      setActiveBoardId(fallback.id);
      resetBoardTransientState();
      return;
    }
    if (elements.length === 0) return;
    pushHistory(elementsRef.current);
    setElements([]);
    setSelectedIds([]);
    setConfirmClear(false);
  };

  const showStyleBar = tool !== "hand" && tool !== "eraser" || selectedIds.length > 0;
  const canUndo = historyTick >= 0 && pastRef.current.length > 0;
  const canRedo = historyTick >= 0 && futureRef.current.length > 0;

  const cursorClass =
    spacePressed || tool === "hand"
      ? "cursor-grab active:cursor-grabbing"
      : tool === "select"
      ? "cursor-default"
      : tool === "text"
      ? "cursor-text"
      : "cursor-crosshair";

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-40 flex flex-col bg-canvas p-3 gap-2"
          : "flex flex-col gap-3"
      }
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-well p-2">
        <div className="flex items-center gap-1 overflow-x-auto max-w-full" role="toolbar" aria-label="เครื่องมือวาด">
          {TOOL_BUTTONS.map((tb) => {
            const active = tool === tb.id && !spacePressed;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => setTool(tb.id)}
                title={`${tb.label} (${tb.keyHint})`}
                aria-label={tb.label}
                aria-pressed={active}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors cursor-pointer ${
                  active
                    ? "bg-cta-bg text-cta-fg"
                    : "text-ink-secondary hover:bg-hover hover:text-ink"
                }`}
              >
                {tb.icon}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="ย้อนกลับ (Ctrl+Z)"
              aria-label="ย้อนกลับ"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-hover hover:text-ink disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="ทำซ้ำ (Ctrl+Shift+Z)"
              aria-label="ทำซ้ำ"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-hover hover:text-ink disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="แสดง/ซ่อนตารางจุด"
              aria-label="แสดงหรือซ่อนตารางจุด"
              aria-pressed={showGrid}
              className={`flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer ${
                showGrid
                  ? "border-accent bg-well text-ink font-medium"
                  : "border-transparent text-ink-muted hover:bg-hover hover:text-ink"
              }`}
            >
              <Grid3x3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              title={fullscreen ? "ออกจากเต็มจอ (Esc)" : "เต็มจอ"}
              aria-label={fullscreen ? "ออกจากเต็มจอ" : "เต็มจอ"}
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-hover hover:text-ink cursor-pointer"
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyPng}
            disabled={elements.length === 0}
            className="rounded-md bg-cta-bg px-3 py-1.5 text-xs font-medium text-cta-fg hover:bg-cta-hover disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            {copyStatus === "copied" ? "คัดลอกแล้ว" : "คัดลอก PNG"}
          </button>
        </div>
      </div>

      {/* Compact Secondary Style Bar (always mounted to prevent CLS) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs min-h-[30px]">
        <div
          inert={!showStyleBar}
          className={`flex flex-wrap items-center gap-4 transition-opacity ${
            showStyleBar ? "opacity-100" : "opacity-40 pointer-events-none"
          }`}
        >
          <div className="flex items-center gap-2">
            {STROKE_COLORS.map((c) => {
              const active = strokeColor === c.key;
              const hex = isDark ? c.dark : c.light;
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-label={`สีเส้น ${c.label}`}
                  aria-pressed={active}
                  onClick={() => updateSelectedStyle({ strokeColor: c.key })}
                  className={`h-5 w-5 rounded-full cursor-pointer transition-transform ring-1 ring-border-strong ${
                    active ? "ring-2 ring-accent scale-110" : ""
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {WIDTH_OPTIONS.map((w) => (
              <button
                key={w.value}
                type="button"
                aria-pressed={strokeWidth === w.value}
                onClick={() => updateSelectedStyle({ strokeWidth: w.value })}
                className={`rounded-md border px-2 py-1 text-xs cursor-pointer ${
                  strokeWidth === w.value
                    ? "border-accent text-ink font-medium bg-well"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {FILL_OPTIONS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={fillStyle === f.value}
                onClick={() => updateSelectedStyle({ fillStyle: f.value })}
                className={`rounded-md border px-2 py-1 text-xs cursor-pointer ${
                  fillStyle === f.value
                    ? "border-accent text-ink font-medium bg-well"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {ROUGHNESS_OPTIONS.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={roughness === r.value}
                onClick={() => updateSelectedStyle({ roughness: r.value })}
                className={`rounded-md border px-2 py-1 text-xs cursor-pointer ${
                  roughness === r.value
                    ? "border-accent text-ink font-medium bg-well"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <>
              {selectedIds.length > 1 && (
                <span className="text-ink-secondary tabular-nums">
                  เลือก {selectedIds.length} ชิ้น
                </span>
              )}
              <button
                type="button"
                onClick={duplicateSelected}
                className="rounded-md border border-border px-2 py-1 text-xs text-ink-secondary hover:text-ink cursor-pointer"
              >
                ทำซ้ำ
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                className="rounded-md border border-danger/40 px-2 py-1 text-xs text-danger hover:bg-danger-soft cursor-pointer"
              >
                ลบ
              </button>
            </>
          )}

          {/* Subtle multi-board controls on the far right */}
          <div className="flex items-center gap-1">
            {boards.length > 1 &&
              (renamingBoard ? (
                <input
                  type="text"
                  autoFocus
                  maxLength={MAX_BOARD_NAME_LENGTH}
                  value={boardNameDraft}
                  onChange={(e) => setBoardNameDraft(e.target.value)}
                  onBlur={() => commitRenameBoard(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitRenameBoard(false);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      e.stopPropagation();
                      commitRenameBoard(true);
                    }
                  }}
                  aria-label="ชื่อบอร์ด"
                  className="w-32 rounded-md border border-accent bg-surface px-2 py-1 text-xs text-ink focus:outline-none"
                />
              ) : (
                <>
                  <select
                    value={activeBoard.id}
                    onChange={(e) => handleSwitchBoard(e.target.value)}
                    aria-label="เลือกบอร์ด"
                    className="max-w-[140px] rounded-md border border-border bg-surface px-2 py-1 text-xs text-ink focus:border-ink focus:outline-none cursor-pointer"
                  >
                    {boards.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={startRenameBoard}
                    title="เปลี่ยนชื่อบอร์ด"
                    aria-label="เปลี่ยนชื่อบอร์ด"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-ink-muted hover:text-ink hover:bg-well cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </>
              ))}
            <button
              type="button"
              onClick={handleAddBoard}
              disabled={boards.length >= MAX_BOARDS}
              title={
                boards.length >= MAX_BOARDS
                  ? `ครบสูงสุด ${MAX_BOARDS} บอร์ดแล้ว`
                  : `เพิ่มบอร์ด (สูงสุด ${MAX_BOARDS})`
              }
              aria-label="เพิ่มบอร์ด"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-ink-secondary hover:text-ink hover:bg-well disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className={`relative rounded-lg border border-border bg-surface overflow-hidden touch-none ${
          fullscreen ? "flex-1 min-h-0" : "h-[560px]"
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onDoubleClick={onDoubleClick}
          className={`block h-full w-full ${cursorClass}`}
        />

        {/* Borderless inline text editor */}
        {editing &&
          (editing.isShapeLabel ? (
            <div
              style={{
                left: editing.screenX,
                top: editing.screenY,
                width: editing.width,
                height: editing.height,
              }}
              className="pointer-events-none absolute z-10 flex items-center justify-center"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={editing.text}
                onChange={(e) => setEditing((prev) => (prev ? { ...prev, text: e.target.value } : null))}
                onBlur={() => commitEditing(false)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    commitEditing(false);
                  } else if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    commitEditing(false);
                  }
                }}
                style={{
                  width: Math.max(64, editing.width - 12 * camera.zoom),
                  color: editing.colorHex,
                  fontSize: `${16 * camera.zoom}px`,
                  lineHeight: `${22 * camera.zoom}px`,
                  outline: "none",
                  border: "none",
                  boxShadow: "none",
                }}
                className="pointer-events-auto resize-none overflow-hidden bg-transparent p-0 m-0 text-center font-medium border-0 outline-none focus:outline-none focus-visible:outline-none"
              />
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              rows={1}
              value={editing.text}
              onChange={(e) => setEditing((prev) => (prev ? { ...prev, text: e.target.value } : null))}
              onBlur={() => commitEditing(false)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  commitEditing(false);
                } else if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  commitEditing(false);
                }
              }}
              style={{
                left: editing.screenX,
                top: editing.screenY,
                minWidth: editing.width,
                width: Math.max(editing.width, 180),
                color: editing.colorHex,
                fontSize: `${16 * camera.zoom}px`,
                lineHeight: `${22 * camera.zoom}px`,
                outline: "none",
                border: "none",
                boxShadow: "none",
              }}
              className="absolute z-10 resize-none overflow-hidden bg-transparent p-0 m-0 text-left font-medium border-0 outline-none focus:outline-none focus-visible:outline-none"
            />
          ))}

        {/* Bottom-left Zoom Controls */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-md border border-border bg-surface/95 px-2 py-1 text-xs">
          <button
            type="button"
            onClick={() => setCamera((p) => ({ ...p, zoom: Math.max(0.25, p.zoom / 1.2) }))}
            aria-label="ซูมออก"
            className="px-2 py-1 text-ink-secondary hover:text-ink cursor-pointer font-mono"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setCamera({ x: 0, y: 0, zoom: 1 })}
            title="รีเซ็ตมุมมอง 100%"
            className="min-w-[44px] font-mono tabular-nums text-ink hover:text-accent cursor-pointer"
          >
            {Math.round(camera.zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setCamera((p) => ({ ...p, zoom: Math.min(4, p.zoom * 1.2) }))}
            aria-label="ซูมเข้า"
            className="px-2 py-1 text-ink-secondary hover:text-ink cursor-pointer font-mono"
          >
            +
          </button>
          <button
            type="button"
            onClick={fitToView}
            className="ml-1 pl-2 border-l border-border text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
          >
            พอดีจอ
          </button>
        </div>

        {/* Empty hint */}
        {hydrated && elements.length === 0 && !editing && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-ink-muted">
            เลือกเครื่องมือด้านบนเพื่อเริ่มวาด หรือดับเบิลคลิกเพื่อพิมพ์ข้อความ
          </div>
        )}
      </div>

      {/* Bottom Export & Clear Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={elements.length === 0}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-ink hover:bg-well disabled:opacity-40 cursor-pointer"
          >
            ดาวน์โหลด PNG
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            disabled={elements.length === 0}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-ink hover:bg-well disabled:opacity-40 cursor-pointer"
          >
            ดาวน์โหลด SVG
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={elements.length === 0}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-ink hover:bg-well disabled:opacity-40 cursor-pointer"
          >
            ส่งออก JSON
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-ink hover:bg-well cursor-pointer"
          >
            นำเข้า JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
          {importError && <span className="text-danger">{importError}</span>}
        </div>

        <div>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={boards.length === 1 && elements.length === 0}
              className="rounded-md px-2 py-1 text-ink-muted hover:text-danger disabled:opacity-40 cursor-pointer"
            >
              {boards.length > 1 ? "ลบบอร์ดนี้" : "ล้างกระดาน"}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="rounded-md bg-danger px-2.5 py-1 text-canvas font-medium cursor-pointer"
              >
                {boards.length > 1 ? "ยืนยันลบบอร์ด" : "ยืนยันล้าง"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-md border border-border px-2.5 py-1 text-ink cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
