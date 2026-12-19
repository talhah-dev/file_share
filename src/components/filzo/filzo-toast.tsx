"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Trash2, Info } from "lucide-react";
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
            className="inline-flex items-center gap-2 rounded-full bg-popover px-4 py-2 text-[13px] font-medium text-foreground ring-1 ring-inset ring-white/[0.12]"
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="size-3.5 text-primary" />
            ) : toast.tone === "destructive" ? (
              <Trash2 className="size-3.5 text-destructive" />
            ) : (
              <Info className="size-3.5 text-muted-foreground" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
