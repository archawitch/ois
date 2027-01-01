"use client";

import { useCallback, useEffect, useState } from "react";
import { Play, Pause, RotateCcw, Volume2, VolumeX, Trash2 } from "lucide-react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { useProfile } from "@/lib/profile";
import { toISODateLocal } from "@/lib/thai-holidays";
import { SegmentedControl } from "../ui/SegmentedControl";
import { inputClass, buttonPrimaryClass, buttonSecondaryClass } from "../ui/Field";

type TimerMode = "pomodoro" | "deep" | "break" | "stopwatch";

interface SessionLog {
  id: string;
  date: string;
  time: string;
  task: string;
  durationSec: number;
  mode: string;
}

const PRESETS: Record<Exclude<TimerMode, "stopwatch">, { label: string; seconds: number }> = {
  pomodoro: { label: "Pomodoro 25 นาที", seconds: 25 * 60 },
  deep: { label: "Deep Work 50 นาที", seconds: 50 * 60 },
  break: { label: "พักสายตา 5 นาที", seconds: 5 * 60 },
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.25);
  } catch {
    // Ignore audio errors
  }
}

export function FocusTimerTool() {
  const { profile } = useProfile();
  const [mode, setMode] = useState<TimerMode>("pomodoro");
  const [seconds, setSeconds] = useState(PRESETS.pomodoro.seconds);
  const [running, setRunning] = useState(false);
  const [task, setTask] = useState("");
  const [muted, setMuted] = useState(false);
  const [todayISO, setTodayISO] = useState("");
  const [logs, setLogs, hydrated] = useLocalStorage<SessionLog[]>("focus-logs", []);
  const defaultTitle = `${profile.appName} — เครื่องมือพนักงานออฟฟิศ`;

  useEffect(() => {
    setTodayISO(toISODateLocal(new Date()));
  }, []);

  const logSession = useCallback(
    (durSec: number) => {
      const now = new Date();
      setLogs((prev) => [
        {
          id: `${Date.now()}`,
          date: toISODateLocal(now),
          time: now.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false }),
          task: task.trim() || "รอบโฟกัส",
          durationSec: durSec,
          mode,
        },
        ...prev,
      ].slice(0, 50));
    },
    [mode, task, setLogs]
  );

  useEffect(() => {
    return () => {
      document.title = defaultTitle;
    };
  }, [defaultTitle]);

  useEffect(() => {
    if (!running) {
      document.title = defaultTitle;
      return;
    }
    document.title = `${formatClock(seconds)} — ${profile.appName}`;
    const id = setInterval(() => {
      setSeconds((prev) => {
        if (mode === "stopwatch") return prev + 1;
        if (prev <= 1) {
          setRunning(false);
          if (!muted) playGentleChime();
          logSession(PRESETS[mode].seconds);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode, muted, seconds, logSession, defaultTitle, profile.appName]);

  const handleModeChange = (next: TimerMode) => {
    setRunning(false);
    setMode(next);
    setSeconds(next === "stopwatch" ? 0 : PRESETS[next].seconds);
  };

  const handleReset = () => {
    setRunning(false);
    if (mode === "stopwatch" && seconds >= 60) {
      logSession(seconds);
    }
    setSeconds(mode === "stopwatch" ? 0 : PRESETS[mode].seconds);
  };

  const todayLogs = todayISO ? logs.filter((l) => l.date === todayISO) : [];
  const todayTotalMin = Math.round(todayLogs.reduce((a, b) => a + b.durationSec, 0) / 60);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className={`lg:col-span-7 flex flex-col items-center gap-6 py-8`}>
        <SegmentedControl
          value={mode}
          onChange={handleModeChange}
          options={[
            { value: "pomodoro", label: "Pomodoro 25" },
            { value: "deep", label: "Deep 50" },
            { value: "break", label: "พัก 5" },
            { value: "stopwatch", label: "จับเวลาเดินหน้า" },
          ]}
        />

        <div className="font-mono text-6xl sm:text-7xl font-semibold tracking-tight text-ink tabular-nums">
          {formatClock(seconds)}
        </div>

        <input
          type="text"
          value={task}
          onChange={(e) => setTask(e.target.value)}
          placeholder="กำลังทำอะไรอยู่? (ไม่บังคับ)"
          className={`${inputClass} max-w-sm text-center`}
        />

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`${buttonPrimaryClass} min-w-[120px]`}
          >
            {running ? (
              <>
                <Pause className="w-4 h-4" /> พัก
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> เริ่ม
              </>
            )}
          </button>
          <button type="button" onClick={handleReset} className={buttonSecondaryClass}>
            <RotateCcw className="w-3.5 h-3.5" /> รีเซ็ต
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "เปิดเสียงเตือน" : "ปิดเสียงเตือน"}
            className={buttonSecondaryClass}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className={`lg:col-span-5 flex flex-col gap-3`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold text-ink">ประวัติรอบโฟกัส</h2>
            <p className="text-xs text-ink-muted tabular-nums">วันนี้สะสม {todayTotalMin} นาที</p>
          </div>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setLogs([])}
              className="text-xs text-ink-muted hover:text-danger inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> ล้างประวัติ
            </button>
          )}
        </div>

        <div className="max-h-72 overflow-y-auto flex flex-col gap-2">
          {!hydrated ? null : logs.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">ยังไม่มีรอบที่เสร็จสิ้น</p>
          ) : (
            logs.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-ink truncate">{l.task}</div>
                  <div className="text-xs text-ink-muted font-mono">
                    {l.date} {l.time}
                  </div>
                </div>
                <span className="font-mono text-ink-secondary tabular-nums shrink-0">
                  {Math.round(l.durationSec / 60)} นาที
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
