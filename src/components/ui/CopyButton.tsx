"use client";

import { useState } from "react";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: "default" | "primary" | "ghost";
  className?: string;
  disabled?: boolean;
}

export function CopyButton({
  text,
  label = "คัดลอก",
  copiedLabel = "คัดลอกแล้ว",
  variant = "default",
  className = "",
  disabled = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text || disabled) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const variantCls =
    variant === "primary"
      ? "bg-cta-bg text-cta-fg hover:bg-cta-hover border border-transparent"
      : variant === "ghost"
      ? "text-ink-secondary hover:text-ink hover:bg-well border border-transparent px-2"
      : "bg-surface text-ink hover:bg-well border border-border";

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !text}
      className={`inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${variantCls} ${className}`}
    >
      {copied ? copiedLabel : label}
    </button>
  );
}
