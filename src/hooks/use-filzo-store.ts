"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { FileUploadItem } from "@/components/ui/file-upload-2";
import {
  useCleanupMutation,
  useClearFilesMutation,
  useClearTextsMutation,
  useCreateTextMutation,
  useDeleteFileMutation,
  useDeleteTextMutation,
  useFilesQuery,
  usePatchFileMutation,
  usePatchTextMutation,
  useTextsQuery,
  useUploadFileMutation,
} from "@/hooks/use-filzo-queries";
import { filzoQueryKeys, type ApiScope } from "@/lib/query-keys";
import type {
  FilzoTab,
  FilzoToastState,
  SharedFileItem,
  SharedTextItem,
  ViewMode,
} from "@/types/filzo";

function createLocalId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function sortItems<T extends { pinned: boolean; createdAt: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
}

export function useFilzoStore() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<FilzoTab>("text");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [onlySameIp, setOnlySameIp] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [uploadQueue, setUploadQueue] = useState<FileUploadItem[]>([]);
  const [toast, setToast] = useState<FilzoToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const scope: ApiScope = onlySameIp ? "same-ip" : "all";

  // Both lists are cached with staleTime: Infinity, so switching Text <-> Files
  // never triggers a refetch until the user clicks Refresh or reloads the page.
  const textsQuery = useTextsQuery(scope);
  const filesQuery = useFilesQuery(scope);

  const createTextMutation = useCreateTextMutation();
  const patchTextMutation = usePatchTextMutation();
  const deleteTextMutation = useDeleteTextMutation();
  const clearTextsMutation = useClearTextsMutation();

  const uploadFileMutation = useUploadFileMutation();
  const patchFileMutation = usePatchFileMutation();
  const deleteFileMutation = useDeleteFileMutation();
  const clearFilesMutation = useClearFilesMutation();

  const cleanupMutation = useCleanupMutation();

  const showToast = useCallback(
    (message: string, tone: FilzoToastState["tone"] = "default") => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
    },
    [],
  );

  // Set client clock after mount for hydration-safe relative timestamps.
  useEffect(() => {
    const tick = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      window.clearTimeout(tick);
      window.clearInterval(interval);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const userIp = textsQuery.data?.clientIp ?? filesQuery.data?.clientIp ?? "";

  const addText = useCallback(
    (raw: string) => {
      const content = raw.trim();
      if (!content) return false;
      setNow(Date.now());

      createTextMutation.mutate(
        { content, sameIpOnly: onlySameIp },
        {
          onSuccess: () => {
            showToast(onlySameIp ? "Sent · Same IP" : "Sent · Global", "success");
          },
          onError: (err) => {
            showToast(err instanceof Error ? err.message : "Failed to send", "destructive");
          },
        },
      );
      return true;
    },
    [onlySameIp, createTextMutation, showToast],
  );

  const togglePinText = useCallback(
    (id: string) => {
      const current = textsQuery.data?.items.find((item) => item.id === id);
      if (!current) return;
      const next = !current.pinned;

      patchTextMutation.mutate(
        { id, pinned: next },
        {
          onSuccess: () => showToast(next ? "Pinned" : "Unpinned"),
          onError: (err) => {
            showToast(err instanceof Error ? err.message : "Failed to update", "destructive");
          },
        },
      );
    },
    [textsQuery.data, patchTextMutation, showToast],
  );

  const toggleScopeText = useCallback(
    (id: string) => {
      const current = textsQuery.data?.items.find((item) => item.id === id);
      if (!current) return;
      const next = !current.sameIpOnly;

      patchTextMutation.mutate(
        { id, sameIpOnly: next },
        {
          onSuccess: () => showToast(next ? "Restricted to same IP" : "Shared globally"),
          onError: (err) => {
            showToast(err instanceof Error ? err.message : "Failed to update", "destructive");
          },
        },
      );
    },
    [textsQuery.data, patchTextMutation, showToast],
  );

  const deleteText = useCallback(
    (id: string) => {
      deleteTextMutation.mutate(id, {
        onSuccess: () => showToast("Deleted", "destructive"),
        onError: (err) => {
          showToast(err instanceof Error ? err.message : "Failed to delete", "destructive");
        },
      });
    },
    [deleteTextMutation, showToast],
  );

  const clearTexts = useCallback(() => {
    clearTextsMutation.mutate(scope, {
      onSuccess: () => showToast("Deleted all texts", "destructive"),
      onError: (err) => {
        showToast(err instanceof Error ? err.message : "Failed to delete all", "destructive");
      },
    });
  }, [clearTextsMutation, scope, showToast]);

  const addFiles = useCallback(
    (selectedFiles: File[]) => {
      if (selectedFiles.length === 0) return;
      setNow(Date.now());

      const batch: FileUploadItem[] = selectedFiles.map((file) => ({
        id: createLocalId("upl"),
        file,
        progress: 0,
        status: "uploading",
      }));

      setUploadQueue((prev) => [...batch, ...prev]);

      batch.forEach(async (entry) => {
        try {
          await uploadFileMutation.mutateAsync({
            file: entry.file,
            sameIpOnly: onlySameIp,
            onProgress: (percentage) => {
              setUploadQueue((prev) =>
                prev.map((q) => (q.id === entry.id ? { ...q, progress: percentage } : q)),
              );
            },
          });

          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === entry.id ? { ...q, progress: 100, status: "success" } : q,
            ),
          );

          showToast(`Uploaded ${entry.file.name}`, "success");

          window.setTimeout(() => {
            setUploadQueue((prev) => prev.filter((q) => q.id !== entry.id));
          }, 1200);
        } catch (err) {
          const message = err instanceof Error ? err.message : "Upload failed";
          setUploadQueue((prev) =>
            prev.map((q) =>
              q.id === entry.id
                ? { ...q, status: "error", errorMessage: message }
                : q,
            ),
          );
          showToast(message, "destructive");
        }
      });
    },
    [onlySameIp, uploadFileMutation, showToast],
  );

  const removeQueueItem = useCallback((id: string) => {
    setUploadQueue((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const togglePinFile = useCallback(
    (id: string) => {
      const current = filesQuery.data?.items.find((item) => item.id === id);
      if (!current) return;
      const next = !current.pinned;

      patchFileMutation.mutate(
        { id, pinned: next },
        {
          onSuccess: () => showToast(next ? "Pinned" : "Unpinned"),
          onError: (err) => {
            showToast(err instanceof Error ? err.message : "Failed to update", "destructive");
          },
        },
      );
    },
    [filesQuery.data, patchFileMutation, showToast],
  );

  const toggleScopeFile = useCallback(
    (id: string) => {
      const current = filesQuery.data?.items.find((item) => item.id === id);
      if (!current) return;
      const next = !current.sameIpOnly;

      patchFileMutation.mutate(
        { id, sameIpOnly: next },
        {
          onSuccess: () => showToast(next ? "Restricted to same IP" : "Shared globally"),
          onError: (err) => {
            showToast(err instanceof Error ? err.message : "Failed to update", "destructive");
          },
        },
      );
    },
    [filesQuery.data, patchFileMutation, showToast],
  );

  const deleteFile = useCallback(
    (id: string) => {
      deleteFileMutation.mutate(id, {
        onSuccess: () => showToast("Deleted", "destructive"),
        onError: (err) => {
          showToast(err instanceof Error ? err.message : "Failed to delete", "destructive");
        },
      });
    },
    [deleteFileMutation, showToast],
  );

  const clearFiles = useCallback(() => {
    clearFilesMutation.mutate(scope, {
      onSuccess: () => {
        setUploadQueue([]);
        showToast("Deleted all files", "destructive");
      },
      onError: (err) => {
        showToast(err instanceof Error ? err.message : "Failed to delete all", "destructive");
      },
    });
  }, [clearFilesMutation, scope, showToast]);

  const downloadFile = useCallback(
    (item: SharedFileItem) => {
      const href = item.downloadUrl || `/api/files/${item.id}/download`;
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = item.name;
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      showToast(`Downloading ${item.name}`, "success");
    },
    [showToast],
  );

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await cleanupMutation.mutateAsync().catch(() => {
        // Keep refresh resilient even if cleanup fails.
      });
      await Promise.all([
        queryClient.refetchQueries({ queryKey: filzoQueryKeys.texts() }),
        queryClient.refetchQueries({ queryKey: filzoQueryKeys.files() }),
      ]);
      setNow(Date.now());
      showToast("Refreshed");
    } catch {
      showToast("Refresh failed", "destructive");
    } finally {
      setIsRefreshing(false);
    }
  }, [cleanupMutation, queryClient, showToast]);

  const visibleTexts = useMemo<SharedTextItem[]>(() => {
    const raw = textsQuery.data?.items ?? [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? raw.filter((item) => item.content.toLowerCase().includes(q))
      : raw;
    return sortItems(filtered);
  }, [textsQuery.data, searchQuery]);

  const visibleFiles = useMemo<SharedFileItem[]>(() => {
    const raw = filesQuery.data?.items ?? [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? raw.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.extension.toLowerCase().includes(q),
        )
      : raw;
    return sortItems(filtered);
  }, [filesQuery.data, searchQuery]);

  const isInitialLoading = textsQuery.isLoading || filesQuery.isLoading;
  const isTextsLoading = textsQuery.isLoading;
  const isFilesLoading = filesQuery.isLoading;
  const isSendingText = createTextMutation.isPending;

  return {
    activeTab,
    setActiveTab,
    viewMode,
    setViewMode,
    onlySameIp,
    setOnlySameIp,
    searchQuery,
    setSearchQuery,
    isInitialLoading,
    isTextsLoading,
    isFilesLoading,
    isSendingText,
    isRefreshing,
    now,
    userIp,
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
