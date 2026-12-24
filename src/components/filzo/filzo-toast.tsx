"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Trash2, Info, RotateCcw } from "lucide-react";
import { EASE_OUT } from "@/lib/ease";
import type { FilzoToastState } from "@/types/filzo";

export interface FilzoToastProps {
  toast: FilzoToastState | null;
}

export function FilzoToast({ toast }: FilzoToastProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[90] flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full bg-popover px-4 py-2 text-[13px] font-medium text-foreground ring-1 ring-inset ring-white/[0.12]"
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
            ) : toast.tone === "destructive" ? (
              <Trash2 className="size-3.5 shrink-0 text-destructive" />
            ) : (
              <Info className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={toast.action.onClick}
                className="ml-0.5 inline-flex cursor-pointer items-center gap-1 rounded-full bg-primary/18 px-2.5 py-0.5 text-[12px] font-semibold text-[#7c3aed] ring-1 ring-inset ring-primary/30 transition-colors hover:bg-primary/28 dark:text-[#e4cdff]"
              >
                <RotateCcw className="size-3" />
                <span>{toast.action.label}</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
