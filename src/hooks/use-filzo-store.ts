"use client";

import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FILZO_STORAGE_KEY,
  MOCK_USER_IP,
  ONE_MONTH_MS,
  SEED_FILES,
  SEED_TEXTS,
} from "@/lib/filzo-constants";
import { getFileCategory, getFileExtension } from "@/lib/filzo-utils";
import type { FileUploadItem } from "@/components/ui/file-upload-2";
import type {
  FilzoTab,
  FilzoToastState,
  SharedFileItem,
  SharedTextItem,
  ViewMode,
} from "@/types/filzo";

interface PersistedState {
  texts: SharedTextItem[];
  files: Omit<SharedFileItem, "previewUrl" | "downloadUrl">[];
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildSeedState(now: number): { texts: SharedTextItem[]; files: SharedFileItem[] } {
  const texts: SharedTextItem[] = SEED_TEXTS.map((s) => ({
    id: s.id,
    content: s.content,
    pinned: s.pinned,
    sameIpOnly: s.sameIpOnly,
    senderIp: s.senderIp,
    createdAt: now - s.ageMs,
    expiresAt: now - s.ageMs + ONE_MONTH_MS,
  }));

  const files: SharedFileItem[] = SEED_FILES.map((s) => ({
    id: s.id,
    name: s.name,
    size: s.size,
    mimeType: s.mimeType,
    extension: s.extension,
    category: s.category,
    pinned: s.pinned,
    sameIpOnly: s.sameIpOnly,
    senderIp: s.senderIp,
    createdAt: now - s.ageMs,
    expiresAt: now - s.ageMs + ONE_MONTH_MS,
  }));

  return { texts, files };
}

function sortItems<T extends { pinned: boolean; createdAt: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
}

export function useFilzoStore() {
  const [activeTab, setActiveTab] = useState<FilzoTab>("text");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [onlySameIp, setOnlySameIp] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  const [texts, setTexts] = useState<SharedTextItem[]>([]);
  const [files, setFiles] = useState<SharedFileItem[]>([]);
  const [uploadQueue, setUploadQueue] = useState<FileUploadItem[]>([]);
  const [toast, setToast] = useState<FilzoToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  const showToast = useCallback(
    (message: string, tone: FilzoToastState["tone"] = "default") => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
    },
    [],
  );

  // Hydrate deterministic state strictly after mount (Next.js 16 cacheComponents safe).
  useEffect(() => {
    const currentNow = Date.now();
    let initialTexts: SharedTextItem[] = [];
    let initialFiles: SharedFileItem[] = [];

    try {
      const raw = localStorage.getItem(FILZO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        initialTexts = (parsed.texts ?? []).filter((t) => t.expiresAt > currentNow);
        initialFiles = (parsed.files ?? []).filter((f) => f.expiresAt > currentNow);
      } else {
        const seeded = buildSeedState(currentNow);
        initialTexts = seeded.texts;
        initialFiles = seeded.files;
      }
    } catch {
      const seeded = buildSeedState(currentNow);
      initialTexts = seeded.texts;
      initialFiles = seeded.files;
    }

    startTransition(() => {
      setNow(currentNow);
      setTexts(initialTexts);
      setFiles(initialFiles);
      setHydrated(true);
    });
  }, []);

  // Persist texts and file metadata to localStorage.
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedState = {
        texts,
        files: files.map((file) => {
          const rest = { ...file };
          delete rest.previewUrl;
          delete rest.downloadUrl;
          return rest;
        }),
      };
      localStorage.setItem(FILZO_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors in restricted environments.
    }
  }, [texts, files, hydrated]);

  // Revoke session object URLs on unmount.
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);

  const addText = useCallback(
    (raw: string) => {
      const content = raw.trim();
      if (!content) return false;
      const ts = Date.now();
      const item: SharedTextItem = {
        id: createId("txt"),
        content,
        pinned: false,
        sameIpOnly: onlySameIp,
        senderIp: MOCK_USER_IP,
        createdAt: ts,
        expiresAt: ts + ONE_MONTH_MS,
      };
      setNow(ts);
      setTexts((prev) => [item, ...prev]);
      showToast(onlySameIp ? "Sent · Same IP" : "Sent · Global", "success");
      return true;
    },
    [onlySameIp, showToast],
  );

  const togglePinText = useCallback(
    (id: string) => {
      setTexts((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const next = !item.pinned;
          showToast(next ? "Pinned" : "Unpinned");
          return { ...item, pinned: next };
        }),
      );
    },
    [showToast],
  );

  const toggleScopeText = useCallback(
    (id: string) => {
      setTexts((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const next = !item.sameIpOnly;
          showToast(next ? "Restricted to same IP" : "Shared globally");
          return { ...item, sameIpOnly: next };
        }),
      );
    },
    [showToast],
  );

  const deleteText = useCallback(
    (id: string) => {
      setTexts((prev) => prev.filter((item) => item.id !== id));
      showToast("Deleted", "destructive");
    },
    [showToast],
  );

  const clearTexts = useCallback(() => {
    setTexts([]);
    showToast("Deleted all texts", "destructive");
  }, [showToast]);

  const addFiles = useCallback(
    (selectedFiles: File[]) => {
      if (selectedFiles.length === 0) return;

      const batch: FileUploadItem[] = selectedFiles.map((file) => ({
        id: createId("upl"),
        file,
        progress: 0,
        status: "uploading",
      }));

      setUploadQueue((prev) => [...batch, ...prev]);

      batch.forEach((entry, idx) => {
        const stepMs = 90 + idx * 35;
        let currentProgress = 0;

        const interval = window.setInterval(() => {
          currentProgress = Math.min(100, currentProgress + 28 + Math.round(Math.random() * 20));
          setUploadQueue((prev) =>
            prev.map((q) => (q.id === entry.id ? { ...q, progress: currentProgress } : q)),
          );

          if (currentProgress >= 100) {
            window.clearInterval(interval);
            const url = URL.createObjectURL(entry.file);
            objectUrlsRef.current.push(url);
            const category = getFileCategory(entry.file.name, entry.file.type);
            const ext = getFileExtension(entry.file.name);
            const ts = Date.now();

            const newFile: SharedFileItem = {
              id: createId("file"),
              name: entry.file.name,
              size: entry.file.size,
              mimeType: entry.file.type || "application/octet-stream",
              extension: ext,
              category,
              previewUrl: category === "image" ? url : undefined,
              downloadUrl: url,
              pinned: false,
              sameIpOnly: onlySameIp,
              senderIp: MOCK_USER_IP,
              createdAt: ts,
              expiresAt: ts + ONE_MONTH_MS,
            };

            setNow(ts);
            setFiles((prev) => [newFile, ...prev]);
            setUploadQueue((prev) =>
              prev.map((q) => (q.id === entry.id ? { ...q, progress: 100, status: "success" } : q)),
            );

            window.setTimeout(() => {
              setUploadQueue((prev) => prev.filter((q) => q.id !== entry.id));
            }, 1400);

            showToast(
              selectedFiles.length === 1
                ? `Added ${entry.file.name}`
                : `Added ${selectedFiles.length} files`,
              "success",
            );
          }
        }, stepMs);
      });
    },
    [onlySameIp, showToast],
  );

  const removeQueueItem = useCallback((id: string) => {
    setUploadQueue((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const togglePinFile = useCallback(
    (id: string) => {
      setFiles((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const next = !item.pinned;
          showToast(next ? "Pinned" : "Unpinned");
          return { ...item, pinned: next };
        }),
      );
    },
    [showToast],
  );

  const toggleScopeFile = useCallback(
    (id: string) => {
      setFiles((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const next = !item.sameIpOnly;
          showToast(next ? "Restricted to same IP" : "Shared globally");
          return { ...item, sameIpOnly: next };
        }),
      );
    },
    [showToast],
  );

  const deleteFile = useCallback(
    (id: string) => {
      setFiles((prev) => {
        const target = prev.find((f) => f.id === id);
        if (target?.downloadUrl) URL.revokeObjectURL(target.downloadUrl);
        return prev.filter((f) => f.id !== id);
      });
      showToast("Deleted", "destructive");
    },
    [showToast],
  );

  const clearFiles = useCallback(() => {
    setFiles((prev) => {
      for (const file of prev) {
        if (file.downloadUrl) URL.revokeObjectURL(file.downloadUrl);
      }
      return [];
    });
    setUploadQueue([]);
    showToast("Deleted all files", "destructive");
  }, [showToast]);

  const downloadFile = useCallback(
    (item: SharedFileItem) => {
      if (item.downloadUrl) {
        const anchor = document.createElement("a");
        anchor.href = item.downloadUrl;
        anchor.download = item.name;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        showToast(`Downloading ${item.name}`, "success");
        return;
      }
      // Demo placeholder download until backend storage is connected.
      const blob = new Blob(
        [
          `Filzo placeholder for "${item.name}"\n`,
          `Size: ${item.size} bytes\n`,
          `Connect backend storage later to serve the real file.\n`,
        ],
        { type: "text/plain;charset=utf-8" },
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${item.name}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      showToast("Preview stub downloaded (backend pending)");
    },
    [showToast],
  );

  const refresh = useCallback(() => {
    setIsRefreshing(true);
    window.setTimeout(() => {
      const ts = Date.now();
      setNow(ts);
      setTexts((prev) => prev.filter((t) => t.expiresAt > ts));
      setFiles((prev) => prev.filter((f) => f.expiresAt > ts));
      setIsRefreshing(false);
      showToast("Refreshed");
    }, 260);
  }, [showToast]);

  const visibleTexts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = texts.filter((item) => {
      if (onlySameIp && !(item.sameIpOnly && item.senderIp === MOCK_USER_IP)) return false;
      if (!onlySameIp && item.sameIpOnly && item.senderIp !== MOCK_USER_IP) return false;
      if (q && !item.content.toLowerCase().includes(q)) return false;
      return true;
    });
    return sortItems(filtered);
  }, [texts, onlySameIp, searchQuery]);

  const visibleFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = files.filter((item) => {
      if (onlySameIp && !(item.sameIpOnly && item.senderIp === MOCK_USER_IP)) return false;
      if (!onlySameIp && item.sameIpOnly && item.senderIp !== MOCK_USER_IP) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.extension.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return sortItems(filtered);
  }, [files, onlySameIp, searchQuery]);

  return {
    activeTab,
    setActiveTab,
    viewMode,
    setViewMode,
    onlySameIp,
    setOnlySameIp,
    searchQuery,
    setSearchQuery,
    isRefreshing,
    hydrated,
    now,
    userIp: MOCK_USER_IP,
    texts: visibleTexts,
    files: visibleFiles,
    allTextsCount: visibleTexts.length,
    allFilesCount: visibleFiles.length,
    uploadQueue,
    toast,
    showToast,
    addText,
    togglePinText,
    toggleScopeText,
    deleteText,
    clearTexts,
    addFiles,
    removeQueueItem,
    togglePinFile,
    toggleScopeFile,
    deleteFile,
    clearFiles,
    downloadFile,
    refresh,
  };
}
