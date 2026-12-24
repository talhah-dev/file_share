import { upload } from "@vercel/blob/client";
import type { ApiScope } from "@/lib/query-keys";
import type { FileCategory, SharedFileItem, SharedTextItem } from "@/types/filzo";

export interface ApiListResponse<T> {
  ok: true;
  items: T[];
  total: number;
  clientIp: string;
  scope: ApiScope;
  room?: string | null;
}

export interface ApiItemResponse<T> {
  ok: true;
  item: T;
}

export interface ApiSearchResponse {
  ok: true;
  query: string;
  type: "all" | "text" | "file";
  scope: ApiScope;
  texts: SharedTextItem[];
  files: SharedFileItem[];
}

export interface ApiCleanupResponse {
  ok: true;
  deletedTexts: number;
  deletedFiles: number;
  cleanedAt: string;
}

interface ApiErrorShape {
  error?: string;
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...init?.headers,
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & ApiErrorShape;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// ── Texts API ────────────────────────────────────────────────────────────────

export function fetchTexts(params: {
  scope: ApiScope;
  room?: string | null;
  q?: string;
  limit?: number;
  offset?: number;
}) {
  const sp = new URLSearchParams({ scope: params.scope });
  if (params.room) sp.set("room", params.room);
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.limit !== undefined) sp.set("limit", String(params.limit));
  if (params.offset !== undefined) sp.set("offset", String(params.offset));
  return requestJson<ApiListResponse<SharedTextItem>>(`/api/texts?${sp.toString()}`);
}

export function createText(input: {
  content: string;
  sameIpOnly: boolean;
  roomCode?: string | null;
}) {
  return requestJson<ApiItemResponse<SharedTextItem>>("/api/texts", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function patchText(id: string, input: { pinned?: boolean; sameIpOnly?: boolean }) {
  return requestJson<ApiItemResponse<SharedTextItem>>(`/api/texts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteText(id: string) {
  return requestJson<{ ok: true; id: string }>(`/api/texts/${id}`, {
    method: "DELETE",
  });
}

export function clearTexts(scope: ApiScope, room?: string | null) {
  const sp = new URLSearchParams({ scope });
  if (room) sp.set("room", room);
  return requestJson<{ ok: true; deletedCount: number }>(`/api/texts?${sp.toString()}`, {
    method: "DELETE",
  });
}

// ── Files API (Vercel Blob + Postgres) ───────────────────────────────────────

export function fetchFiles(params: {
  scope: ApiScope;
  room?: string | null;
  q?: string;
  category?: FileCategory;
  limit?: number;
  offset?: number;
}) {
  const sp = new URLSearchParams({ scope: params.scope });
  if (params.room) sp.set("room", params.room);
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.category) sp.set("category", params.category);
  if (params.limit !== undefined) sp.set("limit", String(params.limit));
  if (params.offset !== undefined) sp.set("offset", String(params.offset));
  return requestJson<ApiListResponse<SharedFileItem>>(`/api/files?${sp.toString()}`);
}

/**
 * Multipart XHR upload fallback with real progress reporting.
 * Used automatically if direct browser-to-Blob client upload fails (e.g. local restrictions).
 */
function uploadFileViaServer(input: {
  file: File;
  sameIpOnly: boolean;
  roomCode?: string | null;
  groupId?: string | null;
  groupLabel?: string | null;
  onProgress?: (percentage: number) => void;
}): Promise<ApiItemResponse<SharedFileItem>> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", input.file);
    formData.append("sameIpOnly", String(input.sameIpOnly));
    if (input.roomCode) formData.append("roomCode", input.roomCode);
    if (input.groupId) formData.append("groupId", input.groupId);
    if (input.groupLabel) formData.append("groupLabel", input.groupLabel);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files");

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && input.onProgress) {
        input.onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      let data: (ApiItemResponse<SharedFileItem> & ApiErrorShape) | null = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && data?.ok) {
        resolve(data);
      } else {
        reject(new Error(data?.error || `Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(formData);
  });
}

/**
 * Uploads directly from the browser to Vercel Blob (supporting huge files with
 * real progress reporting), then persists metadata in Neon Postgres via POST /api/files.
 * Falls back cleanly to multipart upload through `/api/files` if direct upload is unavailable.
 */
export async function uploadFileDirect(input: {
  file: File;
  sameIpOnly: boolean;
  roomCode?: string | null;
  groupId?: string | null;
  groupLabel?: string | null;
  onProgress?: (percentage: number) => void;
}): Promise<ApiItemResponse<SharedFileItem>> {
  const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]+/g, "-") || "file";
  const pathname = `filzo/${Date.now()}-${safeName}`;

  try {
    const blob = await upload(pathname, input.file, {
      access: "public",
      handleUploadUrl: "/api/files/upload-url",
      multipart: input.file.size > 5 * 1024 * 1024,
      onUploadProgress: input.onProgress
        ? (evt) => input.onProgress?.(Math.round(evt.percentage))
        : undefined,
    });

    return requestJson<ApiItemResponse<SharedFileItem>>("/api/files", {
      method: "POST",
      body: JSON.stringify({
        name: input.file.name,
        size: input.file.size,
        mimeType: blob.contentType || input.file.type || "application/octet-stream",
        storageKey: blob.url,
        sameIpOnly: input.sameIpOnly,
        roomCode: input.roomCode ?? null,
        groupId: input.groupId ?? null,
        groupLabel: input.groupLabel ?? null,
      }),
    });
  } catch (directError) {
    // Only fall back to server multipart upload for smaller files where serverless limits allow.
    if (input.file.size <= 4 * 1024 * 1024) {
      return uploadFileViaServer(input);
    }
    throw directError;
  }
}

export function patchFileGroup(groupId: string, input: { pinned?: boolean; groupLabel?: string }) {
  return requestJson<{ ok: true; items: SharedFileItem[] }>(`/api/files/group/${groupId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteFileGroup(groupId: string) {
  return requestJson<{ ok: true; groupId: string; deletedIds: string[] }>(
    `/api/files/group/${groupId}`,
    { method: "DELETE" },
  );
}

export function patchFile(id: string, input: { pinned?: boolean; sameIpOnly?: boolean }) {
  return requestJson<ApiItemResponse<SharedFileItem>>(`/api/files/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteFile(id: string) {
  return requestJson<{ ok: true; id: string }>(`/api/files/${id}`, {
    method: "DELETE",
  });
}

export function clearFiles(scope: ApiScope, room?: string | null) {
  const sp = new URLSearchParams({ scope });
  if (room) sp.set("room", room);
  return requestJson<{ ok: true; deletedCount: number }>(`/api/files?${sp.toString()}`, {
    method: "DELETE",
  });
}

// ── Search & Maintenance API ─────────────────────────────────────────────────

export function searchFilzo(params: {
  q: string;
  type?: "all" | "text" | "file";
  scope?: ApiScope;
  room?: string | null;
  limit?: number;
}) {
  const sp = new URLSearchParams({
    q: params.q.trim(),
    type: params.type ?? "all",
    scope: params.scope ?? "all",
  });
  if (params.room) sp.set("room", params.room);
  if (params.limit !== undefined) sp.set("limit", String(params.limit));
  return requestJson<ApiSearchResponse>(`/api/search?${sp.toString()}`);
}

export function triggerCleanup() {
  return requestJson<ApiCleanupResponse>("/api/cleanup", {
    method: "POST",
  });
}
