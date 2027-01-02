"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useProfile, type ThemePreference } from "@/lib/profile";
import { ACCENT_PRESETS } from "@/lib/accent";
import { APP_NAME_MAX_LENGTH, DEFAULT_APP_NAME, validateAppName } from "@/lib/app-name";
import { prepareSignatureFileToDataUrl } from "@/lib/clipboard-image";
import {
  clearAllOisData,
  downloadText,
  exportAllOisData,
  importAllOisData,
} from "@/lib/storage";
import { NativeDialog } from "./ui/NativeDialog";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Field, inputClass, numberInputClass, buttonPrimaryClass, buttonSecondaryClass } from "./ui/Field";

export function SettingsDialog() {
  const {
    profile,
    updateProfile,
    theme,
    setTheme,
    accent,
    setAccent,
    savedSignature,
    setSavedSignature,
    settingsOpen,
    settingsTab,
    closeSettings,
  } = useProfile();

  const [tab, setTab] = useState<"profile" | "signature" | "theme" | "backup">(settingsTab);
  const [appNameInput, setAppNameInput] = useState(profile.appName);
  const [appNameSaved, setAppNameSaved] = useState(false);
  const [salary, setSalary] = useState(String(profile.baseSalary));
  const [workDays, setWorkDays] = useState(String(profile.workDaysPerMonth));
  const [workHours, setWorkHours] = useState(String(profile.workHoursPerDay));
  const [pvdRate, setPvdRate] = useState(String(profile.pvdRate));
  const [ssoCap, setSsoCap] = useState(String(profile.ssoWageCap));
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sigError, setSigError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sigFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settingsOpen) {
      setTab(settingsTab);
      setBackupMsg(null);
      setConfirmClear(false);
      setAppNameSaved(false);
    }
  }, [settingsOpen, settingsTab]);

  useEffect(() => {
    if (settingsOpen) {
      setAppNameInput(profile.appName);
      setSalary(String(profile.baseSalary));
      setWorkDays(String(profile.workDaysPerMonth));
      setWorkHours(String(profile.workHoursPerDay));
      setPvdRate(String(profile.pvdRate));
      setSsoCap(String(profile.ssoWageCap));
    }
  }, [settingsOpen, profile]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      baseSalary: Math.max(0, Number(salary) || 0),
      workDaysPerMonth: Math.max(1, Math.min(31, Number(workDays) || 30)),
      workHoursPerDay: Math.max(1, Math.min(24, Number(workHours) || 8)),
      pvdRate: Math.max(0, Math.min(15, Number(pvdRate) || 0)),
      ssoWageCap: Math.max(0, Number(ssoCap) || 17500),
    });
    closeSettings();
  };

  const appNameCheck = validateAppName(appNameInput);

  const handleSaveAppName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appNameCheck.ok) return;
    updateProfile({ appName: appNameCheck.value });
    setAppNameSaved(true);
    setTimeout(() => setAppNameSaved(false), 1800);
  };

  const handleResetAppName = () => {
    setAppNameInput(DEFAULT_APP_NAME);
    updateProfile({ appName: DEFAULT_APP_NAME });
    setAppNameSaved(true);
    setTimeout(() => setAppNameSaved(false), 1800);
  };

  const handleExport = () => {
    const json = exportAllOisData();
    const today = new Date().toISOString().slice(0, 10);
    downloadText(json, `${profile.appName.toLowerCase()}-backup-${today}.json`, "application/json;charset=utf-8");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { count } = importAllOisData(text);
      setBackupMsg(`นำเข้าแล้ว ${count} รายการ`);
      setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : "นำเข้าไฟล์ไม่สำเร็จ");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleClear = () => {
    clearAllOisData();
    window.location.reload();
  };

  const handleUploadSignature = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSigError(null);
    try {
      const dataUrl = await prepareSignatureFileToDataUrl(file);
      setSavedSignature(dataUrl);
    } catch {
      setSigError("อ่านไฟล์รูปภาพไม่ได้");
    } finally {
      if (sigFileRef.current) sigFileRef.current.value = "";
    }
  };

  const themeOptions: Array<{ value: ThemePreference; title: string }> = [
    { value: "system", title: "ตามระบบ" },
    { value: "light", title: "สว่าง" },
    { value: "dark", title: "มืด" },
  ];

  return (
    <NativeDialog open={settingsOpen} onClose={closeSettings} title="โปรไฟล์และการตั้งค่า" maxWidthClass="max-w-lg">
      <div className="p-6 flex flex-col gap-6">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "profile", label: "โปรไฟล์" },
            { value: "signature", label: "ลายเซ็น" },
            { value: "theme", label: "ปรับแต่ง" },
            { value: "backup", label: "สำรองข้อมูล" },
          ]}
        />

        {tab === "profile" && (
          <form onSubmit={handleSaveProfile} className="flex flex-col gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="เงินเดือนพื้นฐาน (บาท)" htmlFor="pf-salary">
                <input
                  id="pf-salary"
                  type="number"
                  min={0}
                  step="any"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="กองทุนสำรองเลี้ยงชีพ PVD (%)" htmlFor="pf-pvd">
                <input
                  id="pf-pvd"
                  type="number"
                  min={0}
                  max={15}
                  step="0.5"
                  value={pvdRate}
                  onChange={(e) => setPvdRate(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
              <Field label="วันทำงานต่อเดือน (ฐานโอที)" htmlFor="pf-days">
                <input
                  id="pf-days"
                  type="number"
                  min={1}
                  max={31}
                  value={workDays}
                  onChange={(e) => setWorkDays(e.target.value)}
                  className={numberInputClass}
                />
                <div className="flex gap-2">
                  {[30, 26, 22].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setWorkDays(String(d))}
                      className="rounded-md border border-border px-2 py-1 text-xs text-ink-secondary hover:bg-well cursor-pointer"
                    >
                      {d} วัน
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="ชั่วโมงทำงานต่อวัน" htmlFor="pf-hours">
                <input
                  id="pf-hours"
                  type="number"
                  min={1}
                  max={24}
                  step="0.5"
                  value={workHours}
                  onChange={(e) => setWorkHours(e.target.value)}
                  className={numberInputClass}
                />
              </Field>
            </div>

            <Field label="เพดานค่าจ้างประกันสังคม (บาท/เดือน)" htmlFor="pf-sso">
              <input
                id="pf-sso"
                type="number"
                min={0}
                value={ssoCap}
                onChange={(e) => setSsoCap(e.target.value)}
                className={numberInputClass}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSsoCap("17500")}
                  className="rounded-md border border-border px-2 py-1 text-xs text-ink-secondary hover:bg-well cursor-pointer"
                >
                  17,500 บาท (หัก 875 บาท)
                </button>
                <button
                  type="button"
                  onClick={() => setSsoCap("15000")}
                  className="rounded-md border border-border px-2 py-1 text-xs text-ink-secondary hover:bg-well cursor-pointer"
                >
                  15,000 บาท (หัก 750 บาท)
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={closeSettings} className={buttonSecondaryClass}>
                ปิด
              </button>
              <button type="submit" className={buttonPrimaryClass}>
                บันทึกโปรไฟล์
              </button>
            </div>
          </form>
        )}

        {tab === "signature" && (
          <div className="min-h-[280px] flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <p className="text-sm text-ink-secondary">
                บันทึกลายเซ็นไว้ในเครื่องเพื่อใช้กับเครื่องมือเซ็นสำเนาถูกต้องและเอกสารอื่น ๆ (บันทึกอัตโนมัติ)
              </p>

              {savedSignature ? (
                <div className="min-h-[156px] w-full rounded-lg border border-border bg-white flex items-center justify-center p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={savedSignature}
                    alt="ลายเซ็นในโปรไฟล์"
                    className="max-h-28 w-auto object-contain"
                  />
                </div>
              ) : (
                <div className="min-h-[156px] w-full rounded-lg border border-dashed border-border-strong bg-well/50 flex items-center justify-center p-4 text-xs text-ink-muted">
                  ยังไม่มีลายเซ็นในโปรไฟล์
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {savedSignature ? (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => sigFileRef.current?.click()}
                    className={buttonSecondaryClass}
                  >
                    เปลี่ยนรูป
                  </button>
                  <Link
                    href="/tools/signature"
                    onClick={closeSettings}
                    className={buttonSecondaryClass}
                  >
                    วาดลายเซ็นใหม่
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSavedSignature(null)}
                    className={`${buttonSecondaryClass} text-danger`}
                  >
                    ลบลายเซ็น
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => sigFileRef.current?.click()}
                    className={buttonPrimaryClass}
                  >
                    อัปโหลดรูปลายเซ็น (PNG/JPG)
                  </button>
                  <Link
                    href="/tools/signature"
                    onClick={closeSettings}
                    className={buttonSecondaryClass}
                  >
                    วาดลายเซ็นใหม่
                  </Link>
                </div>
              )}

              <input
                ref={sigFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadSignature(e)}
                className="hidden"
              />
              {sigError && <p className="text-xs text-danger">{sigError}</p>}
            </div>
          </div>
        )}

        {tab === "theme" && (
          <div className="flex flex-col gap-6">
            <form onSubmit={handleSaveAppName} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pf-app-name" className="text-xs font-medium text-ink-secondary">
                  ชื่อแอป (ภาษาอังกฤษเท่านั้น)
                </label>
                {profile.appName !== DEFAULT_APP_NAME && (
                  <button
                    type="button"
                    onClick={handleResetAppName}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    ใช้ชื่อเดิม
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="pf-app-name"
                  type="text"
                  lang="en"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={APP_NAME_MAX_LENGTH}
                  value={appNameInput}
                  onChange={(e) => {
                    setAppNameInput(e.target.value);
                    setAppNameSaved(false);
                  }}
                  placeholder={DEFAULT_APP_NAME}
                  aria-invalid={!appNameCheck.ok}
                  aria-describedby="pf-app-name-hint"
                  className={`${inputClass} font-mono`}
                />
                <button
                  type="submit"
                  disabled={!appNameCheck.ok || appNameCheck.value === profile.appName}
                  className={`${buttonPrimaryClass} shrink-0 disabled:opacity-40`}
                >
                  บันทึก
                </button>
              </div>
              <div id="pf-app-name-hint" className="min-h-[16px] text-xs">
                {!appNameCheck.ok ? (
                  <span className="text-danger">{appNameCheck.error}</span>
                ) : appNameSaved ? (
                  <span className="text-positive">บันทึกแล้ว</span>
                ) : (
                  <span className="text-ink-muted">ใช้ A–Z หรือ a–z ไม่เกิน {APP_NAME_MAX_LENGTH} ตัวอักษร</span>
                )}
              </div>
            </form>

            <div className="flex flex-col gap-3">
              <span className="text-xs font-medium text-ink-secondary">ธีม</span>
              <div className="flex flex-wrap gap-2">
                {themeOptions.map((opt) => {
                  const active = theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTheme(opt.value)}
                      className={`inline-flex items-center rounded-md border px-3 py-2 text-xs transition-colors cursor-pointer ${
                        active
                          ? "border-accent bg-well text-ink font-semibold"
                          : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                      }`}
                    >
                      {opt.title}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-xs font-medium text-ink-secondary">สีหลัก</span>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PRESETS.map((p) => {
                  const active = accent.preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAccent({ ...accent, preset: p.id })}
                      className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors cursor-pointer ${
                        active
                          ? "border-accent bg-well text-ink font-semibold"
                          : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 ring-1 ring-border-strong/80"
                        style={{ backgroundColor: p.swatch }}
                        aria-hidden="true"
                      />
                      <span>{p.label}</span>
                    </button>
                  );
                })}

                <label
                  className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors cursor-pointer ${
                    accent.preset === "custom"
                      ? "border-accent bg-well text-ink font-semibold"
                      : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                  }`}
                >
                  <input
                    type="color"
                    value={accent.customHex}
                    onChange={(e) => setAccent({ preset: "custom", customHex: e.target.value })}
                    aria-label="เลือกสีหลักกำหนดเอง"
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="font-mono">{accent.preset === "custom" ? accent.customHex.toUpperCase() : "กำหนดเอง"}</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {tab === "backup" && (
          <div className="flex flex-col gap-6">
            <p className="text-sm text-ink-secondary">
              ข้อมูลทั้งหมดเก็บอยู่ในที่เก็บข้อมูลของเบราว์เซอร์เครื่องนี้เท่านั้น
            </p>

            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={handleExport} className={buttonPrimaryClass}>
                ส่งออกไฟล์ JSON
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} className={buttonSecondaryClass}>
                นำเข้าไฟล์ JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImport}
                className="hidden"
              />
            </div>

            {backupMsg && <p className="text-xs text-ink">{backupMsg}</p>}

            <div className="border-t border-border pt-6 flex flex-col gap-3">
              <span className="text-xs font-medium text-danger">ล้างข้อมูลทั้งหมดในเครื่องนี้</span>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="self-start rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-medium text-danger cursor-pointer"
                >
                  ล้างข้อมูล {profile.appName}
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClear}
                    className="rounded-md bg-danger px-3 py-2 text-xs font-medium text-canvas cursor-pointer"
                  >
                    ยืนยันลบข้อมูล
                  </button>
                  <button type="button" onClick={() => setConfirmClear(false)} className={buttonSecondaryClass}>
                    ยกเลิก
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
