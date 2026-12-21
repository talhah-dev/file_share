"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearFiles,
  clearTexts,
  createText,
  deleteFile,
  deleteText,
  fetchFiles,
  fetchTexts,
  patchFile,
  patchText,
  searchFilzo,
  triggerCleanup,
  uploadFileDirect,
  type ApiListResponse,
} from "@/lib/api-client";
import { filzoQueryKeys, type ApiScope } from "@/lib/query-keys";
import type { FileCategory, SharedFileItem, SharedTextItem } from "@/types/filzo";

function sortByPinnedAndDate<T extends { pinned: boolean; createdAt: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
}

// ── Queries (cache-first, never refetch on tab switch) ───────────────────────

export function useTextsQuery(scope: ApiScope, q = "") {
  return useQuery({
    queryKey: filzoQueryKeys.textList(scope, q),
    queryFn: () => fetchTexts({ scope, q }),
  });
}

export function useFilesQuery(scope: ApiScope, q = "", category?: FileCategory) {
  return useQuery({
    queryKey: filzoQueryKeys.fileList(scope, q, category),
    queryFn: () => fetchFiles({ scope, q, category }),
  });
}

export function useSearchQuery(
  q: string,
  type: "all" | "text" | "file" = "all",
  scope: ApiScope = "all",
) {
  const trimmed = q.trim();
  return useQuery({
    queryKey: filzoQueryKeys.search(trimmed, type, scope),
    queryFn: () => searchFilzo({ q: trimmed, type, scope }),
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
      const scopes: ApiScope[] = created.sameIpOnly ? ["all", "same-ip"] : ["all"];
      for (const scope of scopes) {
        queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
          filzoQueryKeys.textList(scope, ""),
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

          // If toggled off sameIpOnly, drop from same-ip list cache cleanly.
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
    mutationFn: clearTexts,
    onSuccess: (_res, scope) => {
      queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
        filzoQueryKeys.textList(scope, ""),
        (old) => (old ? { ...old, items: [], total: 0 } : old),
      );
      if (scope === "all") {
        queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
          filzoQueryKeys.textList("same-ip", ""),
          (old) => (old ? { ...old, items: [], total: 0 } : old),
        );
      } else {
        queryClient.setQueryData<ApiListResponse<SharedTextItem>>(
          filzoQueryKeys.textList("all", ""),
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
      const scopes: ApiScope[] = created.sameIpOnly ? ["all", "same-ip"] : ["all"];
      for (const scope of scopes) {
        queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
          filzoQueryKeys.fileList(scope, ""),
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

export function useClearFilesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearFiles,
    onSuccess: (_res, scope) => {
      queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
        filzoQueryKeys.fileList(scope, ""),
        (old) => (old ? { ...old, items: [], total: 0 } : old),
      );
      if (scope === "all") {
        queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
          filzoQueryKeys.fileList("same-ip", ""),
          (old) => (old ? { ...old, items: [], total: 0 } : old),
        );
      } else {
        queryClient.setQueryData<ApiListResponse<SharedFileItem>>(
          filzoQueryKeys.fileList("all", ""),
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
