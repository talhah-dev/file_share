"use client";

import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { WifiOff } from "lucide-react";
import { KineticTextLoader } from "@/components/ui/kinetic-text-loader";
import { EASE_OUT } from "@/lib/ease";

export interface FilzoPageLoaderProps {
  visible: boolean;
  isOffline?: boolean;
}

/**
 * Full-page loading screen backed by KineticTextLoader.
 * Mounted only when the network is slow/offline or a main load takes too long.
 */
export function FilzoPageLoader({ visible, isOffline = false }: FilzoPageLoaderProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background/95 backdrop-blur-md"
        >
          <KineticTextLoader text="Loading" />
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            {isOffline ? (
              <>
                <WifiOff className="size-3.5 text-secondary" />
                Waiting for network…
              </>
            ) : (
              "Slow connection…"
            )}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
