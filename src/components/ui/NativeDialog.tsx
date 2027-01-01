"use client";

import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  hideHeader?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function NativeDialog({
  open,
  onClose,
  title,
  hideHeader = false,
  maxWidthClass = "max-w-lg",
  children,
}: NativeDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback for browsers without native dialog closedby="any" (e.g. Safari)
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const handleClose = () => {
    const dialog = ref.current;
    if (dialog) dialog.returnValue = "";
    onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={hideHeader ? undefined : titleId}
      aria-label={hideHeader ? title : undefined}
      onClose={handleClose}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} max-h-[85dvh] rounded-lg border border-border-strong bg-surface text-ink p-0 shadow-xl overflow-hidden`}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {!hideHeader && (
        <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4 shrink-0">
          <h2 id={titleId} className="text-sm font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="ปิดหน้าต่าง"
            className="rounded-md p-1 text-ink-muted hover:text-ink hover:bg-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <div className="overflow-y-auto flex-1">{children}</div>
    </dialog>
  );
}
