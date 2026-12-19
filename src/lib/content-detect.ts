export type TextContentKind = "link" | "json" | "code" | "text";

export interface DetectedTextContent {
  kind: TextContentKind;
  language?: "json" | "shell" | "code";
  url?: string;
  hostname?: string;
  inlineUrl?: { url: string; hostname: string };
  formattedJson?: string;
}

const SINGLE_URL_RE = /^https?:\/\/[^\s<>"{}|\\^`[\]]+$/i;
const INLINE_URL_RE = /https?:\/\/[^\s<>"{}|\\^`[\]]+/i;
const SHELL_START_RE =
  /^(?:\$\s*)?(?:curl|wget|npm|npx|pnpm|yarn|bun|git|docker|kubectl|ssh|scp|cd|ls|cat|echo|export|chmod|chown|mkdir|rm|cp|mv|grep|rg|find|python3?|pip3?|node|deno|go|cargo|rustc|apt|brew)\s+/;
const CODE_SIGNAL_RE =
  /(?:^|\n)\s*(?:import\s+.+\s+from\s+|export\s+(?:default\s+)?(?:function|const|class|interface|type)\s+|const\s+\w+\s*=|let\s+\w+\s*=|function\s+\w+\s*\(|class\s+\w+|def\s+\w+\s*\(|SELECT\s+.+\s+FROM\s+|INSERT\s+INTO\s+|UPDATE\s+.+\s+SET\s+|CREATE\s+TABLE\s+|#include\s+<|package\s+\w+)/im;
const CODE_PUNCT_RE =
  /(?:=>|===|!==|\|\||&&|->|::|\{\s*\n|\}\s*$|;\s*$|\/\*[\s\S]*\*\/|<\w+[^>]*>[\s\S]*<\/\w+>)/m;

export function getSafeHttpUrl(raw: string): { url: string; hostname: string } | null {
  try {
    const cleaned = raw.trim().replace(/[),.;:!?]+$/, "");
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const hostname = parsed.hostname.replace(/^www\./, "");
    if (!hostname) return null;
    return { url: parsed.toString(), hostname };
  } catch {
    return null;
  }
}

export function detectTextContent(raw: string): DetectedTextContent {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: "text" };

  // 1. Standalone URL
  if (!/\s/.test(trimmed) && SINGLE_URL_RE.test(trimmed)) {
    const safe = getSafeHttpUrl(trimmed);
    if (safe) {
      return {
        kind: "link",
        url: safe.url,
        hostname: safe.hostname,
      };
    }
  }

  // 2. Valid JSON object or array
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object") {
        return {
          kind: "json",
          language: "json",
          formattedJson: JSON.stringify(parsed, null, 2),
        };
      }
    } catch {
      // Fall through to code/text detection
    }
  }

  // 3. Shell command (single or multi-line starting with known CLI)
  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? "";
  if (SHELL_START_RE.test(firstLine)) {
    return { kind: "code", language: "shell" };
  }

  // 4. General source code / SQL / HTML snippet
  const hasCodeKeyword = CODE_SIGNAL_RE.test(trimmed);
  const hasCodePunct = CODE_PUNCT_RE.test(trimmed);
  const isMultiline = trimmed.includes("\n");
  if (hasCodeKeyword || (isMultiline && hasCodePunct)) {
    return { kind: "code", language: "code" };
  }

  // 5. Plain text — still extract first safe URL if present so cards show a clickable chip
  const inlineMatch = trimmed.match(INLINE_URL_RE);
  if (inlineMatch?.[0]) {
    const safe = getSafeHttpUrl(inlineMatch[0]);
    if (safe) {
      return { kind: "text", inlineUrl: safe };
    }
  }

  return { kind: "text" };
}

export function isTextPreviewableExtension(ext: string): boolean {
  return [
    "txt",
    "md",
    "mdx",
    "json",
    "csv",
    "tsv",
    "js",
    "jsx",
    "ts",
    "tsx",
    "mjs",
    "cjs",
    "py",
    "go",
    "rs",
    "java",
    "c",
    "cpp",
    "h",
    "cs",
    "rb",
    "php",
    "sql",
    "html",
    "css",
    "scss",
    "xml",
    "yml",
    "yaml",
    "toml",
    "env",
    "log",
    "sh",
    "bash",
    "zsh",
    "ini",
  ].includes(ext.toLowerCase());
}

export function detectLanguageFromExtension(ext: string): "json" | "shell" | "code" | "plain" {
  const lower = ext.toLowerCase();
  if (lower === "json") return "json";
  if (["sh", "bash", "zsh"].includes(lower)) return "shell";
  if (["txt", "md", "mdx", "csv", "tsv", "log"].includes(lower)) return "plain";
  return "code";
}
