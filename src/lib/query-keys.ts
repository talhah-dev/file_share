export type ApiScope = "all" | "same-ip";

export const filzoQueryKeys = {
  all: ["filzo"] as const,

  texts: () => [...filzoQueryKeys.all, "texts"] as const,
  textList: (scope: ApiScope, q = "") =>
    [...filzoQueryKeys.texts(), { scope, q: q.trim() }] as const,
  textDetail: (id: string) => [...filzoQueryKeys.texts(), "detail", id] as const,

  files: () => [...filzoQueryKeys.all, "files"] as const,
  fileList: (scope: ApiScope, q = "", category?: string) =>
    [...filzoQueryKeys.files(), { scope, q: q.trim(), category: category ?? "" }] as const,
  fileDetail: (id: string) => [...filzoQueryKeys.files(), "detail", id] as const,

  search: (q: string, type: "all" | "text" | "file" = "all", scope: ApiScope = "all") =>
    [...filzoQueryKeys.all, "search", { q: q.trim(), type, scope }] as const,
};
