export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface ParsedUrlInfo {
  url: string;
  domain: string;
  pathname: string;
}

/** Parses a standalone http(s) URL string, returning null if not a single URL. */
export function parseStandaloneUrl(text: string): ParsedUrlInfo | null {
  const trimmed = text.trim();
  if (!/^https?:\/\/\S+$/i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    return {
      url: parsed.href,
      domain: parsed.hostname.replace(/^www\./, ''),
      pathname: parsed.pathname === '/' ? '' : parsed.pathname,
    };
  } catch {
    return null;
  }
}

/** Detects fenced markdown code blocks or multi-line code heuristics. */
export function detectCodeSnippet(
  text: string,
): { code: string; language: string } | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```$/);
  if (fenced) {
    return {
      language: fenced[1]?.trim() || 'plaintext',
      code: fenced[2] ?? '',
    };
  }

  const lines = trimmed.split('\n');
  if (lines.length >= 2) {
    const hasCodeTokens =
      /^(import |export |const |let |var |function |class |def |async |return |SELECT |CREATE |package |func )/m.test(
        trimmed,
      ) || /=>\s*\{|\{\s*$|;\s*$/m.test(trimmed);
    if (hasCodeTokens) {
      let language = 'typescript';
      if (/^\s*(def |import \w+|from \w+ import)/m.test(trimmed)) language = 'python';
      else if (/^\s*(SELECT|INSERT|UPDATE|CREATE TABLE)\b/im.test(trimmed)) language = 'sql';
      else if (/^\s*\{[\s\S]*"[\w-]+"\s*:/.test(trimmed)) language = 'json';
      return { code: text, language };
    }
  }

  return null;
}

/** Detects markdown checklist lines (`- [ ] item` or `- [x] item`). */
export function parseChecklistLines(
  text: string,
): Array<{ text: string; done: boolean }> | null {
  const lines = text.trim().split('\n');
  if (lines.length === 0) return null;
  const items: Array<{ text: string; done: boolean }> = [];
  for (const line of lines) {
    const match = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (!match) return null;
    items.push({
      done: match[1]?.toLowerCase() === 'x',
      text: match[2]?.trim() ?? '',
    });
  }
  return items.length > 0 ? items : null;
}
