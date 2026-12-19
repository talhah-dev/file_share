"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Download, QrCode, X } from "lucide-react";
import { AnimatedQrCode } from "@/components/ui/qr-code";
import { buildShareLink } from "@/lib/filzo-utils";
import type { PreviewTarget } from "@/types/filzo";

export interface QrCodeDialogProps {
  target: PreviewTarget | null;
  onClose: () => void;
  onToast?: (message: string, tone?: "default" | "success" | "destructive") => void;
}

/**
 * Minimal native modal `<dialog>` displaying only the Ripple-animated QR code
 * and a Save PNG button.
 */
export function QrCodeDialog({ target, onClose, onToast }: QrCodeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const qrLink = useMemo(() => {
    if (!target) return "";
    return buildShareLink(target.kind, target.item.id);
  }, [target]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (target && !dialog.open) {
      dialog.showModal();
    } else if (!target && dialog.open) {
      dialog.close();
    }
  }, [target]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">.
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

  const handleSavePng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !target) return;
    const url = canvas.toDataURL("image/png");
    const anchor = document.createElement("a");
    anchor.href = url;
    const base =
      target.kind === "file"
        ? target.item.name.replace(/\.[^.]+$/, "")
        : `filzo-${target.item.id}`;
    anchor.download = `${base}-qr.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    onToast?.("QR saved", "success");
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      aria-labelledby="filzo-qr-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      className="filzo-dialog m-auto w-[min(92vw,292px)] rounded-[18px] bg-popover p-0 text-foreground ring-1 ring-inset ring-border-strong backdrop:bg-[#09080b]/60"
    >
      {target && (
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <QrCode className="size-4 shrink-0 text-primary" />
              <h1 id="filzo-qr-title" className="truncate text-[14.5px] font-medium">
                {target.kind === "file" ? target.item.name : "QR code"}
              </h1>
            </div>

            <form method="dialog">
              <button
                type="submit"
                value="close"
                aria-label="Close"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-surface-container text-muted-foreground outline-none transition-colors hover:bg-surface-container-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" />
              </button>
            </form>
          </div>

          <div className="flex items-center justify-center p-4">
            <AnimatedQrCode
              key={target.item.id}
              canvasRef={canvasRef}
              value={qrLink}
              shown
              variant="ripple"
              size={260}
              ink="#120f17"
              paper="#ffffff"
            />
          </div>

          <div className="flex items-center justify-center border-t border-border px-4 py-3">
            <button
              type="button"
              onClick={handleSavePng}
              className="filzo-btn-primary inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold"
            >
              <Download className="size-3.5" />
              <span>Save PNG</span>
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
