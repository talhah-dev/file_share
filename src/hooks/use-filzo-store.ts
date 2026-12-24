"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { FileUploadItem } from "@/components/ui/file-upload-2";
import {
  sortByPinnedAndDate,
  useClearFilesMutation,
  useClearTextsMutation,
  useCreateTextMutation,
  useDeleteFileGroupMutation,
  useDeleteFileMutation,
  useDeleteTextMutation,
  useFilesQuery,
  usePatchFileGroupMutation,
  usePatchFileMutation,
  usePatchTextMutation,
  useTextsQuery,
  useUploadFileMutation,
} from "@/hooks/use-filzo-queries";
import type { ApiListResponse } from "@/lib/api-client";
import { filzoQueryKeys, type ApiScope } from "@/lib/query-keys";
import type {
  FilzoTab,
  FilzoToastState,
  SharedFileItem,
  SharedTextItem,
  ViewMode,
} from "@/types/filzo";

const UNDO_DELAY_MS = 4500;

function createLocalId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeClientRoom(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned.length > 0 ? cleaned : null;
}

export function useFilzoStore() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<FilzoTab>("text");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [onlySameIp, setOnlySameIp] = useState(false);
  const [roomCode, setRoomCodeState] = useState<string | null>(null);
  const [roomName, setRoomNameState] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [uploadQueue, setUploadQueue] = useState<FileUploadItem[]>([]);
  const [toast, setToast] = useState<FilzoToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pendingDeletesRef = useRef<Map<string, { timer: number; flush: () => void }>>(
    new Map(),
  );

  const scope: ApiScope = onlySameIp ? "same-ip" : "all";

  // Both lists are cached with staleTime: Infinity, so switching Text <-> Files
  // never triggers a refetch until the user clicks Refresh or reloads the page.
  const textsQuery = useTextsQuery(scope, roomCode);
  const filesQuery = useFilesQuery(scope, roomCode);

  const createTextMutation = useCreateTextMutation();
  const patchTextMutation = usePatchTextMutation();
  const deleteTextMutation = useDeleteTextMutation();
  const clearTextsMutation = useClearTextsMutation();

  const uploadFileMutation = useUploadFileMutation();
  const patchFileMutation = usePatchFileMutation();
  const patchFileGroupMutation = usePatchFileGroupMutation();
  const deleteFileMutation = useDeleteFileMutation();
  const deleteFileGroupMutation = useDeleteFileGroupMutation();
  const clearFilesMutation = useClearFilesMutation();

  const showToast = useCallback(
    (
      message: string,
      tone: FilzoToastState["tone"] = "default",
      options?: { action?: FilzoToastState["action"]; durationMs?: number },
    ) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone, action: options?.action });
      toastTimerRef.current = window.setTimeout(
        () => setToast(null),
        options?.durationMs ?? 2600,
      );
    },
    [],
  );

  const setRoomCode = useCallback((next: string | null, nextName?: string | null) => {
    const cleaned = normalizeClientRoom(next);
    setRoomCodeState(cleaned);
    setRoomNameState(cleaned ? (nextName ?? null) : null);
    setSearchQuery("");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (cleaned) {
        url.searchParams.set("room", cleaned);
        if (nextName) url.searchParams.set("roomName", nextName);
        else url.searchParams.delete("roomName");
      } else {
        url.searchParams.delete("room");
        url.searchParams.delete("roomName");
      }
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, []);

  // Read initial ?room=, ?roomName=, ?tab=, and ?shared=1 parameters on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialRoom = normalizeClientRoom(params.get("room"));
    const initialRoomName = params.get("roomName");
    const initialTab = params.get("tab");
    const shared = params.get("shared");

    const initTimer = window.setTimeout(() => {
      if (initialRoom) {
        setRoomCodeState(initialRoom);
        if (initialRoomName) setRoomNameState(initialRoomName);
      }
      if (initialTab === "files") setActiveTab("files");
      else if (initialTab === "text") setActiveTab("text");

      if (shared === "1") {
        showToast("Shared to Filzo", "success");
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("shared");
        cleanUrl.searchParams.delete("tab");
        window.history.replaceState(
          null,
          "",
          cleanUrl.pathname + cleanUrl.search + cleanUrl.hash,
        );
      } else if (shared === "error") {
        showToast("Could not receive shared item", "destructive");
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("shared");
        window.history.replaceState(
          null,
          "",
          cleanUrl.pathname + cleanUrl.search + cleanUrl.hash,
        );
      }
    }, 0);

    return () => window.clearTimeout(initTimer);
  }, [showToast]);

  // Set client clock after mount for hydration-safe relative timestamps & flush pending deletes on unload.
  useEffect(() => {
    const pendingMap = pendingDeletesRef.current;
    const tick = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    const flushAll = () => {
      for (const entry of pendingMap.values()) {
        window.clearTimeout(entry.timer);
        entry.flush();
      }
      pendingMap.clear();
    };
    window.addEventListener("beforeunload", flushAll);
    return () => {
      window.clearTimeout(tick);
      window.clearInterval(interval);
      window.removeEventListener("beforeunload", flushAll);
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
        { content, sameIpOnly: onlySameIp, roomCode },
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
    [onlySameIp, roomCode, createTextMutation, showToast],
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
      const item =
        textsQuery.data?.items.find((t) => t.id === id) ??
        queryClient
          .getQueryData<ApiListResponse<SharedTextItem>>(
            filzoQueryKeys.textList("all", roomCode, ""),
          )
          ?.items.find((t) => t.id === id);

      if (!item) {
        deleteTextMutation.mutate(id);
        return;
      }

      // Cancel any existing pending delete for the same id
      const existing = pendingDeletesRef.current.get(`text:${id}`);
      if (existing) window.clearTimeout(existing.timer);

      // Optimistically remove from all text caches immediately
      queryClient.setQueriesData<ApiListResponse<SharedTextItem>>(
        { queryKey: filzoQueryKeys.texts() },
        (old) => {
          if (!old) return old;
          const next = old.items.filter((t) => t.id !== id);
          if (next.length === old.items.length) return old;
          return { ...old, items: next, total: Math.max(0, old.total - 1) };
        },
      );

      const restore = () => {
        const pending = pendingDeletesRef.current.get(`text:${id}`);
        if (pending) {
          window.clearTimeout(pending.timer);
          pendingDeletesRef.current.delete(`text:${id}`);
        }
        const targetRoom = item.roomCode ?? null;
        const scopes: ApiScope[] = item.sameIpOnly ? ["all", "same-ip"] : ["all"];
        for (const s of scopes) {
          queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
            filzoQueryKeys.textList(s, targetRoom, ""),
            (old) => {
              if (!old) return old;
              if (old.items.some((t) => t.id === id)) return old;
              return {
                ...old,
                items: sortByPinnedAndDate([item, ...old.items]),
                total: old.total + 1,
              };
            },
          );
        }
        showToast("Restored", "success");
      };

      const flush = () => {
        pendingDeletesRef.current.delete(`text:${id}`);
        deleteTextMutation.mutate(id, {
          onError: () => restore(),
        });
      };

      const timer = window.setTimeout(flush, UNDO_DELAY_MS);
      pendingDeletesRef.current.set(`text:${id}`, { timer, flush });

      showToast("Deleted", "destructive", {
        durationMs: UNDO_DELAY_MS,
        action: { label: "Undo", onClick: restore },
      });
    },
    [textsQuery.data, queryClient, roomCode, deleteTextMutation, showToast],
  );

  const clearTexts = useCallback(() => {
    for (const [key, entry] of pendingDeletesRef.current.entries()) {
      if (key.startsWith("text:")) {
        window.clearTimeout(entry.timer);
        pendingDeletesRef.current.delete(key);
      }
    }
    clearTextsMutation.mutate(
      { scope, room: roomCode },
      {
        onSuccess: () => showToast("Deleted all texts", "destructive"),
        onError: (err) => {
          showToast(err instanceof Error ? err.message : "Failed to delete all", "destructive");
        },
      },
    );
  }, [clearTextsMutation, scope, roomCode, showToast]);

  const addFiles = useCallback(
    (
      selectedFiles: File[],
      options?: { asGroup?: boolean; groupLabel?: string },
    ) => {
      if (selectedFiles.length === 0) return;
      setNow(Date.now());

      const shouldGroup = Boolean(options?.asGroup && selectedFiles.length > 1);
      const groupId =
        shouldGroup && typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : null;
      const groupLabel = shouldGroup
        ? options?.groupLabel?.trim().slice(0, 80) || `${selectedFiles.length} files`
        : null;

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
            roomCode,
            groupId,
            groupLabel,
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

          showToast(
            shouldGroup ? `Uploaded to ${groupLabel}` : `Uploaded ${entry.file.name}`,
            "success",
          );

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
    [onlySameIp, roomCode, uploadFileMutation, showToast],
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
      const item =
        filesQuery.data?.items.find((f) => f.id === id) ??
        queryClient
          .getQueryData<ApiListResponse<SharedFileItem>>(
            filzoQueryKeys.fileList("all", roomCode, ""),
          )
          ?.items.find((f) => f.id === id);

      if (!item) {
        deleteFileMutation.mutate(id);
        return;
      }

      const existing = pendingDeletesRef.current.get(`file:${id}`);
      if (existing) window.clearTimeout(existing.timer);

      queryClient.setQueriesData<ApiListResponse<SharedFileItem>>(
        { queryKey: filzoQueryKeys.files() },
        (old) => {
          if (!old) return old;
          const next = old.items.filter((f) => f.id !== id);
          if (next.length === old.items.length) return old;
          return { ...old, items: next, total: Math.max(0, old.total - 1) };
        },
      );

      const restore = () => {
        const pending = pendingDeletesRef.current.get(`file:${id}`);
        if (pending) {
          window.clearTimeout(pending.timer);
          pendingDeletesRef.current.delete(`file:${id}`);
        }
        const targetRoom = item.roomCode ?? null;
        const scopes: ApiScope[] = item.sameIpOnly ? ["all", "same-ip"] : ["all"];
        for (const s of scopes) {
          queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
            filzoQueryKeys.fileList(s, targetRoom, ""),
            (old) => {
              if (!old) return old;
              if (old.items.some((f) => f.id === id)) return old;
              return {
                ...old,
                items: sortByPinnedAndDate([item, ...old.items]),
                total: old.total + 1,
              };
            },
          );
        }
        showToast("Restored", "success");
      };

      const flush = () => {
        pendingDeletesRef.current.delete(`file:${id}`);
        deleteFileMutation.mutate(id, {
          onError: () => restore(),
        });
      };

      const timer = window.setTimeout(flush, UNDO_DELAY_MS);
      pendingDeletesRef.current.set(`file:${id}`, { timer, flush });

      showToast("Deleted", "destructive", {
        durationMs: UNDO_DELAY_MS,
        action: { label: "Undo", onClick: restore },
      });
    },
    [filesQuery.data, queryClient, roomCode, deleteFileMutation, showToast],
  );

  const clearFiles = useCallback(() => {
    for (const [key, entry] of pendingDeletesRef.current.entries()) {
      if (key.startsWith("file:")) {
        window.clearTimeout(entry.timer);
        pendingDeletesRef.current.delete(key);
      }
    }
    clearFilesMutation.mutate(
      { scope, room: roomCode },
      {
        onSuccess: () => {
          setUploadQueue([]);
          showToast("Deleted all files", "destructive");
        },
        onError: (err) => {
          showToast(err instanceof Error ? err.message : "Failed to delete all", "destructive");
        },
      },
    );
  }, [clearFilesMutation, scope, roomCode, showToast]);

  const togglePinFileGroup = useCallback(
    (groupId: string, currentlyPinned: boolean) => {
      const next = !currentlyPinned;
      patchFileGroupMutation.mutate(
        { groupId, pinned: next },
        {
          onSuccess: () => showToast(next ? "Group pinned" : "Group unpinned"),
          onError: (err) => {
            showToast(err instanceof Error ? err.message : "Failed to update group", "destructive");
          },
        },
      );
    },
    [patchFileGroupMutation, showToast],
  );

  const deleteFileGroup = useCallback(
    (groupId: string, groupItems: SharedFileItem[]) => {
      if (groupItems.length === 0) return;

      const existing = pendingDeletesRef.current.get(`group:${groupId}`);
      if (existing) window.clearTimeout(existing.timer);

      const idSet = new Set(groupItems.map((i) => i.id));
      queryClient.setQueriesData<ApiListResponse<SharedFileItem>>(
        { queryKey: filzoQueryKeys.files() },
        (old) => {
          if (!old) return old;
          const next = old.items.filter((f) => !idSet.has(f.id));
          if (next.length === old.items.length) return old;
          return { ...old, items: next, total: Math.max(0, next.length) };
        },
      );

      const restore = () => {
        const pending = pendingDeletesRef.current.get(`group:${groupId}`);
        if (pending) {
          window.clearTimeout(pending.timer);
          pendingDeletesRef.current.delete(`group:${groupId}`);
        }
        const targetRoom = groupItems[0]?.roomCode ?? null;
        const hasPrivate = groupItems.some((i) => i.sameIpOnly);
        const scopes: ApiScope[] = hasPrivate ? ["all", "same-ip"] : ["all"];
        for (const s of scopes) {
          queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
            filzoQueryKeys.fileList(s, targetRoom, ""),
            (old) => {
              if (!old) return old;
              const existingIds = new Set(old.items.map((f) => f.id));
              const additions = groupItems.filter((f) => !existingIds.has(f.id));
              if (additions.length === 0) return old;
              return {
                ...old,
                items: sortByPinnedAndDate([...additions, ...old.items]),
                total: old.total + additions.length,
              };
            },
          );
        }
        showToast("Group restored", "success");
      };

      const flush = () => {
        pendingDeletesRef.current.delete(`group:${groupId}`);
        deleteFileGroupMutation.mutate(groupId, {
          onError: () => restore(),
        });
      };

      const timer = window.setTimeout(flush, UNDO_DELAY_MS);
      pendingDeletesRef.current.set(`group:${groupId}`, { timer, flush });

      showToast(`Deleted ${groupItems.length} files`, "destructive", {
        durationMs: UNDO_DELAY_MS,
        action: { label: "Undo", onClick: restore },
      });
    },
    [queryClient, deleteFileGroupMutation, showToast],
  );

  const downloadFileGroup = useCallback(
    (groupId: string, label: string) => {
      const anchor = document.createElement("a");
      anchor.href = `/api/files/group/${groupId}/download`;
      anchor.download = `${label}.zip`;
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      showToast(`Downloading ${label}.zip`, "success");
    },
    [showToast],
  );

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
  }, [queryClient, showToast]);

  const visibleTexts = useMemo<SharedTextItem[]>(() => {
    const raw = textsQuery.data?.items ?? [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? raw.filter((item) => item.content.toLowerCase().includes(q))
      : raw;
    return sortByPinnedAndDate(filtered);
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
    return sortByPinnedAndDate(filtered);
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
    roomCode,
    roomName,
    setRoomCode,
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
    togglePinFileGroup,
    toggleScopeFile,
    deleteFile,
    deleteFileGroup,
    clearFiles,
    downloadFile,
    downloadFileGroup,
    refresh,
  };
}
