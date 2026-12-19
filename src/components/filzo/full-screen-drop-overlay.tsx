"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { CloudUpload, Globe, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EASE_OUT } from "@/lib/ease";

export interface FullScreenDropOverlayProps {
  visible: boolean;
  onlySameIp: boolean;
}

/**
 * Full-viewport overlay displayed while dragging files anywhere over Filzo.
 * Uses flat tonal styling matching DESIGN.md (no gradients).
 */
export function FullScreenDropOverlay({
  visible,
  onlySameIp,
}: FullScreenDropOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT }}
          className="pointer-events-none fixed inset-0 z-[95] flex items-center justify-center bg-background/85 p-5 backdrop-blur-md sm:p-8"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-[24px] border-2 border-dashed border-primary/60 bg-surface-container/40 px-6 text-center"
          >
            <div className="flex size-16 items-center justify-center rounded-[18px] bg-primary/15 text-primary ring-1 ring-inset ring-primary/35">
              <CloudUpload className="size-7" strokeWidth={1.9} />
            </div>

            <p className="text-[22px] font-semibold tracking-[-0.025em] text-foreground sm:text-[26px]">
              Drop files to share
            </p>

            <p className="text-[13px] text-on-surface-subtle">
              Any file type · No size limit
            </p>

            <Badge variant={onlySameIp ? "default" : "muted"} className="mt-1 px-2.5 py-1 text-[11.5px]">
              {onlySameIp ? (
                <>
                  <Shield className="size-3" /> Same IP
                </>
              ) : (
                <>
                  <Globe className="size-3" /> Global
                </>
              )}
            </Badge>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
