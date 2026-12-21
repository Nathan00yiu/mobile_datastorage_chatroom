import type { ClipboardEvent } from 'react';
import { detectCodeSnippet, parseChecklistLines, parseStandaloneUrl } from '@/utils/formatters';

export type PasteDetection =
  | { kind: 'files'; files: File[] }
  | { kind: 'code'; code: string; language: string }
  | { kind: 'link'; url: string; domain: string }
  | { kind: 'checklist'; items: Array<{ text: string; done: boolean }> };

/**
 * Inspects clipboard paste events for files/images, code snippets, URLs, or checklists.
 * Returns true if the paste was intercepted as a structured mode, false for normal text paste.
 */
export function detectStructuredPaste(
  e: ClipboardEvent<HTMLElement>,
): PasteDetection | null {
  const files = Array.from(e.clipboardData.files ?? []);
  if (files.length > 0) {
    return { kind: 'files', files };
  }

  const text = e.clipboardData.getData('text/plain');
  if (!text) return null;

  // VS Code sets a custom MIME type with language metadata
  const vscodeMetaRaw = e.clipboardData.getData('vscode-editor-data');
  if (vscodeMetaRaw) {
    try {
      const meta = JSON.parse(vscodeMetaRaw) as { mode?: string };
      return { kind: 'code', code: text, language: meta.mode || 'typescript' };
    } catch {
      // Ignore malformed metadata
    }
  }

  const checklist = parseChecklistLines(text);
  if (checklist) {
    return { kind: 'checklist', items: checklist };
  }

  const urlInfo = parseStandaloneUrl(text);
  if (urlInfo) {
    return { kind: 'link', url: urlInfo.url, domain: urlInfo.domain };
  }

  const codeInfo = detectCodeSnippet(text);
  if (codeInfo) {
    return { kind: 'code', code: codeInfo.code, language: codeInfo.language };
  }

  return null;
}
