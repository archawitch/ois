import React from "react";

interface FieldProps {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({ label, hint, htmlFor, children, className = "" }: FieldProps) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <label htmlFor={htmlFor} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
        {hint && <span className="text-xs font-mono text-ink-muted leading-snug">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export const inputClass =
  "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none transition-colors";

export const numberInputClass = `${inputClass} tabular-nums font-mono`;

export const wellClass = "rounded-lg bg-well p-6";

export const cardClass = "rounded-lg border border-border bg-surface p-6";

export const sectionClass = "border-t border-border pt-6";

export const buttonPrimaryClass =
  "inline-flex items-center justify-center gap-2 rounded-md bg-cta-bg px-4 py-2 text-sm font-medium text-cta-fg hover:bg-cta-hover transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap";

export const buttonSecondaryClass =
  "inline-flex items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-well transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap";
