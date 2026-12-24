"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearFiles,
  clearTexts,
  createText,
  deleteFile,
  deleteFileGroup,
  deleteText,
  fetchFiles,
  fetchTexts,
  patchFile,
  patchFileGroup,
  patchText,
  searchFilzo,
  triggerCleanup,
  uploadFileDirect,
  type ApiListResponse,
} from "@/lib/api-client";
import { filzoQueryKeys, type ApiScope } from "@/lib/query-keys";
import type { FileCategory, SharedFileItem, SharedTextItem } from "@/types/filzo";

export function sortByPinnedAndDate<T extends { pinned: boolean; createdAt: number }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
}

// ── Queries (cache-first, never refetch on tab switch) ───────────────────────

export function useTextsQuery(scope: ApiScope, room: string | null = null, q = "") {
  return useQuery({
    queryKey: filzoQueryKeys.textList(scope, room, q),
    queryFn: () => fetchTexts({ scope, room, q }),
  });
}

export function useFilesQuery(
  scope: ApiScope,
  room: string | null = null,
  q = "",
  category?: FileCategory,
) {
  return useQuery({
    queryKey: filzoQueryKeys.fileList(scope, room, q, category),
    queryFn: () => fetchFiles({ scope, room, q, category }),
  });
}

export function useSearchQuery(
  q: string,
  type: "all" | "text" | "file" = "all",
  scope: ApiScope = "all",
  room: string | null = null,
) {
  const trimmed = q.trim();
  return useQuery({
    queryKey: filzoQueryKeys.search(trimmed, type, scope, room),
    queryFn: () => searchFilzo({ q: trimmed, type, scope, room }),
    enabled: trimmed.length > 0,
  });
}

// ── Text mutations (instant cache updates without full refetch) ──────────────

export function useCreateTextMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createText,
    onSuccess: (res) => {
      const created = res.item;
      const room = created.roomCode ?? null;
      const scopes: ApiScope[] = created.sameIpOnly ? ["all", "same-ip"] : ["all"];
      for (const scope of scopes) {
        queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
          filzoQueryKeys.textList(scope, room, ""),
          (old) => {
            if (!old) return old;
            return {
              ...old,
              items: sortByPinnedAndDate([created, ...old.items]),
              total: old.total + 1,
            };
          },
        );
      }
    },
  });
}

export function usePatchTextMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; pinned?: boolean; sameIpOnly?: boolean }) =>
      patchText(id, input),
    onSuccess: (res) => {
      const updated = res.item;
      queryClient.setQueriesData<ApiListResponse<SharedTextItem>>(
        { queryKey: filzoQueryKeys.texts() },
        (old) => {
          if (!old) return old;
          const exists = old.items.some((item) => item.id === updated.id);
          if (!exists) return old;

          if (old.scope === "same-ip" && !updated.sameIpOnly) {
            return {
              ...old,
              items: old.items.filter((item) => item.id !== updated.id),
              total: Math.max(0, old.total - 1),
            };
          }

          return {
            ...old,
            items: sortByPinnedAndDate(
              old.items.map((item) => (item.id === updated.id ? updated : item)),
            ),
          };
        },
      );
    },
  });
}

export function useDeleteTextMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteText,
    onSuccess: (res) => {
      queryClient.setQueriesData<ApiListResponse<SharedTextItem>>(
        { queryKey: filzoQueryKeys.texts() },
        (old) => {
          if (!old) return old;
          const next = old.items.filter((item) => item.id !== res.id);
          if (next.length === old.items.length) return old;
          return { ...old, items: next, total: Math.max(0, old.total - 1) };
        },
      );
    },
  });
}

export function useClearTextsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ scope, room }: { scope: ApiScope; room?: string | null }) =>
      clearTexts(scope, room),
    onSuccess: (_res, { scope, room }) => {
      const r = room ?? null;
      queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
        filzoQueryKeys.textList(scope, r, ""),
        (old) => (old ? { ...old, items: [], total: 0 } : old),
      );
      if (scope === "all") {
        queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
          filzoQueryKeys.textList("same-ip", r, ""),
          (old) => (old ? { ...old, items: [], total: 0 } : old),
        );
      } else {
        queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
          filzoQueryKeys.textList("all", r, ""),
          (old) => {
            if (!old) return old;
            const next = old.items.filter((item) => !item.sameIpOnly);
            return { ...old, items: next, total: next.length };
          },
        );
      }
    },
  });
}

// ── File mutations (instant cache updates without full refetch) ──────────────

export function useUploadFileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadFileDirect,
    onSuccess: (res) => {
      const created = res.item;
      const room = created.roomCode ?? null;
      const scopes: ApiScope[] = created.sameIpOnly ? ["all", "same-ip"] : ["all"];
      for (const scope of scopes) {
        queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
          filzoQueryKeys.fileList(scope, room, ""),
          (old) => {
            if (!old) return old;
            return {
              ...old,
              items: sortByPinnedAndDate([created, ...old.items]),
              total: old.total + 1,
            };
          },
        );
      }
    },
  });
}

export function usePatchFileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; pinned?: boolean; sameIpOnly?: boolean }) =>
      patchFile(id, input),
    onSuccess: (res) => {
      const updated = res.item;
      queryClient.setQueriesData<ApiListResponse<SharedFileItem>>(
        { queryKey: filzoQueryKeys.files() },
        (old) => {
          if (!old) return old;
          const exists = old.items.some((item) => item.id === updated.id);
          if (!exists) return old;

          if (old.scope === "same-ip" && !updated.sameIpOnly) {
            return {
              ...old,
              items: old.items.filter((item) => item.id !== updated.id),
              total: Math.max(0, old.total - 1),
            };
          }

          return {
            ...old,
            items: sortByPinnedAndDate(
              old.items.map((item) => (item.id === updated.id ? updated : item)),
            ),
          };
        },
      );
    },
  });
}

export function useDeleteFileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteFile,
    onSuccess: (res) => {
      queryClient.setQueriesData<ApiListResponse<SharedFileItem>>(
        { queryKey: filzoQueryKeys.files() },
        (old) => {
          if (!old) return old;
          const next = old.items.filter((item) => item.id !== res.id);
          if (next.length === old.items.length) return old;
          return { ...old, items: next, total: Math.max(0, old.total - 1) };
        },
      );
    },
  });
}

export function usePatchFileGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, ...input }: { groupId: string; pinned?: boolean; groupLabel?: string }) =>
      patchFileGroup(groupId, input),
    onSuccess: (res) => {
      const byId = new Map(res.items.map((item) => [item.id, item]));
      queryClient.setQueriesData<ApiListResponse<SharedFileItem>>(
        { queryKey: filzoQueryKeys.files() },
        (old) => {
          if (!old) return old;
          let changed = false;
          const next = old.items.map((item) => {
            const updated = byId.get(item.id);
            if (!updated) return item;
            changed = true;
            return updated;
          });
          if (!changed) return old;
          return { ...old, items: sortByPinnedAndDate(next) };
        },
      );
    },
  });
}

export function useDeleteFileGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteFileGroup,
    onSuccess: (res) => {
      const removed = new Set(res.deletedIds);
      queryClient.setQueriesData<ApiListResponse<SharedFileItem>>(
        { queryKey: filzoQueryKeys.files() },
        (old) => {
          if (!old) return old;
          const next = old.items.filter((item) => !removed.has(item.id));
          if (next.length === old.items.length) return old;
          return { ...old, items: next, total: Math.max(0, next.length) };
        },
      );
    },
  });
}

export function useClearFilesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ scope, room }: { scope: ApiScope; room?: string | null }) =>
      clearFiles(scope, room),
    onSuccess: (_res, { scope, room }) => {
      const r = room ?? null;
      queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
        filzoQueryKeys.fileList(scope, r, ""),
        (old) => (old ? { ...old, items: [], total: 0 } : old),
      );
      if (scope === "all") {
        queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
          filzoQueryKeys.fileList("same-ip", r, ""),
          (old) => (old ? { ...old, items: [], total: 0 } : old),
        );
      } else {
        queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
          filzoQueryKeys.fileList("all", r, ""),
          (old) => {
            if (!old) return old;
            const next = old.items.filter((item) => !item.sameIpOnly);
            return { ...old, items: next, total: next.length };
          },
        );
      }
    },
  });
}

// ── Cleanup mutation ─────────────────────────────────────────────────────────

export function useCleanupMutation() {
  return useMutation({
    mutationFn: triggerCleanup,
  });
}
