export type ApiScope = "all" | "same-ip";

export const filzoQueryKeys = {
  all: ["filzo"] as const,

  texts: () => [...filzoQueryKeys.all, "texts"] as const,
  textList: (scope: ApiScope, room: string | null = null, q = "") =>
    [...filzoQueryKeys.texts(), { scope, room: room ?? "", q: q.trim() }] as const,
  textDetail: (id: string) => [...filzoQueryKeys.texts(), "detail", id] as const,

  files: () => [...filzoQueryKeys.all, "files"] as const,
  fileList: (scope: ApiScope, room: string | null = null, q = "", category?: string) =>
    [
      ...filzoQueryKeys.files(),
      { scope, room: room ?? "", q: q.trim(), category: category ?? "" },
    ] as const,
  fileDetail: (id: string) => [...filzoQueryKeys.files(), "detail", id] as const,

  search: (
    q: string,
    type: "all" | "text" | "file" = "all",
    scope: ApiScope = "all",
    room: string | null = null,
  ) => [...filzoQueryKeys.all, "search", { q: q.trim(), type, scope, room: room ?? "" }] as const,
};
