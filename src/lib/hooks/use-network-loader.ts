"use client";

import { useEffect, useState } from "react";

interface NetworkInformationLike extends EventTarget {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
}

function isSlowConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  if (!navigator.onLine) return true;
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  if (conn.effectiveType === "slow-2g" || conn.effectiveType === "2g") return true;
  if (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 0.7) return true;
  return false;
}

/**
 * Only exposes `showLoader = true` when the browser is offline,
 * on a visibly slow network, or while a main async load lasts longer
 * than `delayMs` — preventing unnecessary loader flashes on fast loads.
 */
export function useNetworkLoader(isBusy: boolean, delayMs = 350) {
  const [slowOrOffline, setSlowOrOffline] = useState(false);
  const [busyTooLong, setBusyTooLong] = useState(false);

  useEffect(() => {
    const syncNetwork = () => setSlowOrOffline(isSlowConnection());
    syncNetwork();

    window.addEventListener("online", syncNetwork);
    window.addEventListener("offline", syncNetwork);
    const nav = navigator as Navigator & { connection?: NetworkInformationLike };
    nav.connection?.addEventListener?.("change", syncNetwork);

    return () => {
      window.removeEventListener("online", syncNetwork);
      window.removeEventListener("offline", syncNetwork);
      nav.connection?.removeEventListener?.("change", syncNetwork);
    };
  }, []);

  useEffect(() => {
    if (!isBusy) {
      const clearTimer = window.setTimeout(() => setBusyTooLong(false), 0);
      return () => window.clearTimeout(clearTimer);
    }
    const timer = window.setTimeout(() => setBusyTooLong(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [isBusy, delayMs]);

  return {
    showLoader: slowOrOffline || busyTooLong,
    isOffline: typeof navigator !== "undefined" ? !navigator.onLine && slowOrOffline : false,
  };
}
