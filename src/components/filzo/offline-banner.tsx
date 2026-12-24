"use client";

import React, { useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { WifiOff } from "lucide-react";
import { EASE_OUT } from "@/lib/ease";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerSnapshot() {
  return true;
}

export function OfflineBanner() {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getServerSnapshot,
  );

  return (
    <AnimatePresence initial={false}>
      {!isOnline && (
        <motion.div
          role="status"
          aria-live="assertive"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="fixed inset-x-0 top-3 z-[85] flex justify-center px-4"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-4 py-1.5 text-[12.5px] font-medium text-foreground ring-1 ring-inset ring-destructive/45">
            <WifiOff className="size-3.5 shrink-0 text-destructive" />
            <span>You&apos;re offline — changes won&apos;t sync yet</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
