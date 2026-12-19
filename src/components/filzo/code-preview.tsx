"use client";

import React, { useMemo } from "react";
import { cn } from "@/lib/utils";

type TokenKind =
  | "plain"
  | "comment"
  | "string"
  | "number"
  | "keyword"
  | "key"
  | "flag"
  | "punct";

interface Token {
  kind: TokenKind;
  value: string;
}

const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: "text-on-surface-variant",
  comment: "text-on-surface-subtle italic",
  string: "text-[#047857] dark:text-[#7ee7b7]",
  number: "text-[#b45309] dark:text-[#f5b971]",
  keyword: "text-[#7c3aed] dark:text-[#c792ff] font-medium",
  key: "text-[#be185d] dark:text-[#ff9ffc]",
  flag: "text-[#0369a1] dark:text-[#7dd3fc]",
  punct: "text-muted-foreground",
};

const CODE_KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "function",
  "return",
  "if",
  "else",
  "for",
  "while",
  "switch",
  "case",
  "break",
  "continue",
  "import",
  "from",
  "export",
  "default",
  "type",
  "interface",
  "class",
  "extends",
  "implements",
  "new",
  "async",
  "await",
  "try",
  "catch",
  "finally",
  "throw",
  "true",
  "false",
  "null",
  "undefined",
  "def",
  "None",
  "True",
  "False",
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "INTO",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "TABLE",
  "JOIN",
  "ORDER",
  "BY",
  "LIMIT",
  "package",
  "func",
  "struct",
  "fn",
  "pub",
  "match",
]);

function tokenize(code: string, language: "json" | "shell" | "code"): Token[] {
  const tokens: Token[] = [];
  let pattern: RegExp;

  if (language === "json") {
    pattern =
      /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}\[\]:,])/g;
  } else if (language === "shell") {
    pattern =
      /(#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|((?:^|\s)--?[a-zA-Z0-9-]+)|(https?:\/\/[^\s"'<>]+)|(\b\d+(?:\.\d+)?\b)|([|&;><])/gm;
  } else {
    pattern =
      /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)|([{}()[\].,;:+\-*/=<>!&|?])/g;
  }

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: "plain", value: code.slice(lastIndex, match.index) });
    }
    const value = match[0];

    if (language === "json") {
      if (match[1]) tokens.push({ kind: "key", value });
      else if (match[2]) tokens.push({ kind: "string", value });
      else if (match[3]) tokens.push({ kind: "keyword", value });
      else if (match[4]) tokens.push({ kind: "number", value });
      else tokens.push({ kind: "punct", value });
    } else if (language === "shell") {
      if (match[1]) tokens.push({ kind: "comment", value });
      else if (match[2]) tokens.push({ kind: "string", value });
      else if (match[3]) tokens.push({ kind: "flag", value });
      else if (match[4]) tokens.push({ kind: "string", value });
      else if (match[5]) tokens.push({ kind: "number", value });
      else tokens.push({ kind: "punct", value });
    } else {
      if (match[1]) tokens.push({ kind: "comment", value });
      else if (match[2]) tokens.push({ kind: "string", value });
      else if (match[3]) tokens.push({ kind: "number", value });
      else if (match[4]) {
        tokens.push({
          kind: CODE_KEYWORDS.has(value) ? "keyword" : "plain",
          value,
        });
      } else {
        tokens.push({ kind: "punct", value });
      }
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < code.length) {
    tokens.push({ kind: "plain", value: code.slice(lastIndex) });
  }

  return tokens;
}

export interface CodePreviewProps {
  code: string;
  language: "json" | "shell" | "code";
  className?: string;
}

/**
 * Safe React-rendered syntax highlighter (zero dangerouslySetInnerHTML, zero extra packages).
 * Styled with flat tonal surfaces and light/dark contrast tokens matching DESIGN.md.
 */
export function CodePreview({ code, language, className }: CodePreviewProps) {
  const tokens = useMemo(() => tokenize(code, language), [code, language]);

  return (
    <pre
      className={cn(
        "overflow-x-auto rounded-[12px] bg-black/[0.035] p-3.5 font-mono text-[13px] leading-[1.68] ring-1 ring-inset ring-border select-text dark:bg-black/30",
        className,
      )}
    >
      <code>
        {tokens.map((token, idx) =>
          token.kind === "plain" ? (
            <React.Fragment key={idx}>{token.value}</React.Fragment>
          ) : (
            <span key={idx} className={TOKEN_CLASS[token.kind]}>
              {token.value}
            </span>
          ),
        )}
      </code>
    </pre>
  );
}
