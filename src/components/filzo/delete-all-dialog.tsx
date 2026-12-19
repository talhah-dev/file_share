"use client";

import React, { useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import type { FilzoTab } from "@/types/filzo";

export interface DeleteAllDialogProps {
  open: boolean;
  tab: FilzoTab;
  count: number;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Native modal `<dialog>` confirming deletion of all items in the active tab.
 * Safe default focus is placed on Cancel (per Modern Web Guidance).
 */
export function DeleteAllDialog({
  open,
  tab,
  count,
  onCancel,
  onConfirm,
}: DeleteAllDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const label = tab === "text" ? "texts" : "files";

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      aria-labelledby="filzo-delete-all-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onCancel();
      }}
      className="filzo-dialog m-auto w-[min(92vw,390px)] rounded-[18px] bg-popover p-0 text-foreground ring-1 ring-inset ring-border-strong backdrop:bg-[#09080b]/60"
    >
      {open && (
        <div className="p-5">
          <div className="mb-3 flex size-10 items-center justify-center rounded-[12px] bg-destructive/15 text-destructive ring-1 ring-inset ring-destructive/25">
            <Trash2 className="size-4" />
          </div>

          <h1 id="filzo-delete-all-title" className="text-[16px] font-semibold tracking-[-0.015em]">
            Delete all {label}?
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-[1.55] text-muted-foreground">
            Are you sure you want to delete {count} {count === 1 ? "item" : "items"}? This cannot be undone.
          </p>

          <div className="mt-5 flex items-center justify-end gap-2">
            <form method="dialog">
              <button
                type="submit"
                value="cancel"
                autoFocus
                className="filzo-surface-interactive inline-flex h-9 cursor-pointer items-center justify-center rounded-[10px] px-3.5 text-[13px] font-medium text-on-surface-variant outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Cancel
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                onConfirm();
                onCancel();
              }}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-destructive px-3.5 text-[13px] font-semibold text-white outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="size-3.5" />
              <span>Delete all</span>
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
