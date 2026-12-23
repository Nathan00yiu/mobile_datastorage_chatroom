import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copyTextToClipboard } from '@/utils/clipboard';

let shikiHighlighterPromise: Promise<{
  codeToHtml: (code: string, opts: { lang: string; theme: string }) => string;
}> | null = null;

function getShiki() {
  if (!shikiHighlighterPromise) {
    shikiHighlighterPromise = import('shiki').then((mod) =>
      mod.createHighlighter({
        themes: ['github-dark-default'],
        langs: ['typescript', 'javascript', 'python', 'json', 'sql', 'bash', 'html', 'css'],
      }),
    );
  }
  return shikiHighlighterPromise;
}

export function CodeBlockView({
  code,
  language = 'plaintext',
  filename,
}: {
  code: string;
  language?: string;
  filename?: string;
}) {
  const [highlightedHtml, setHighlightedHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Defer highlighting slightly so fast virtualized scrolling stays at 60fps
    const timer = setTimeout(() => {
      void getShiki()
        .then((hl) => {
          if (cancelled) return;
          try {
            const html = hl.codeToHtml(code, {
              lang: language.toLowerCase(),
              theme: 'github-dark-default',
            });
            setHighlightedHtml(html);
          } catch {
            // Fallback to plain monospace for unsupported languages
          }
        })
        .catch(() => {
          // Ignore lazy-load failure; plain monospace remains visible
        });
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, language]);

  const handleCopyCode = async () => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1200);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0d1117] text-xs">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1 text-[11px] text-slate-400">
        <span className="font-mono">{filename ? `${filename} (${language})` : language}</span>
        <button
          type="button"
          onClick={handleCopyCode}
          aria-label="Copy code snippet"
          className="vault-interactive flex min-h-10 items-center gap-1 rounded-lg px-2 py-1 hover:bg-white/10"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      {highlightedHtml ? (
        <div
          className="vault-selectable-text overflow-x-auto p-3 font-mono leading-relaxed [&>pre]:!m-0 [&>pre]:!bg-transparent [&>pre]:!p-0"
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      ) : (
        <pre className="vault-selectable-text m-0 overflow-x-auto p-3 font-mono leading-relaxed text-slate-200">
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}
