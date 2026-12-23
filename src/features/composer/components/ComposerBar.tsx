import { Code2, FileText, ImagePlus, Paperclip, SendHorizontal, X } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import { getRepositories } from '@/data/repositories/container';
import { detectStructuredPaste } from '@/features/composer/hooks/usePasteHandler';
import { useStreamStore } from '@/features/stream/store';
import { formatBytes } from '@/utils/formatters';
import { generateId } from '@/utils/id';

function StagedFilePreview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const isImage = file.type.startsWith('image/');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isImage) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, isImage]);

  if (isImage && previewUrl) {
    return (
      <div className="relative h-16 w-16 overflow-hidden rounded-xl border border-white/15 bg-black/30">
        <img src={previewUrl} alt={file.name} className="h-full w-full object-cover" />
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${file.name}`}
          className="vault-interactive absolute top-0.5 right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-11 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs"
      style={{
        borderColor: 'var(--vault-border)',
        backgroundColor: 'var(--vault-surface-elevated)',
      }}
    >
      <FileText className="h-4 w-4 shrink-0" style={{ color: 'var(--vault-accent)' }} />
      <div className="min-w-0">
        <p className="max-w-[140px] truncate font-medium">{file.name}</p>
        <p className="text-[10px]" style={{ color: 'var(--vault-text-muted)' }}>
          {formatBytes(file.size)}
        </p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
        className="vault-interactive flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ComposerBar({
  roomId,
  keyboardOpen = false,
  externalFiles = [],
  onClearExternalFiles,
}: {
  roomId: string | null;
  keyboardOpen?: boolean;
  externalFiles?: File[];
  onClearExternalFiles?: () => void;
}) {
  const sendEntry = useStreamStore((s) => s.sendEntry);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'text' | 'code'>('text');
  const [codeLang, setCodeLang] = useState('typescript');
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  }, [text, mode]);

  useEffect(() => {
    if (externalFiles.length > 0) {
      setStagedFiles((prev) => [...prev, ...externalFiles]);
      onClearExternalFiles?.();
    }
  }, [externalFiles, onClearExternalFiles]);

  const handleSend = async () => {
    if (!roomId) return;
    const trimmed = text.trim();
    if (!trimmed && stagedFiles.length === 0) return;

    if (stagedFiles.length > 0) {
      const filesToUpload = stagedFiles;
      setUploadError(null);
      try {
        const blobsRepo = getRepositories().blobs;
        const metas = await Promise.all(filesToUpload.map((f) => blobsRepo.saveFile(f)));
        const ids = metas.map((m) => m.id);
        setStagedFiles([]);
        setText('');
        await sendEntry({
          roomId,
          type: 'media',
          content: trimmed || metas.map((m) => m.filename).join(', '),
          attachmentIds: ids,
        });
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Failed to attach files.');
      }
      return;
    }

    setText('');
    if (mode === 'code') {
      setMode('text');
      await sendEntry({
        roomId,
        type: 'code',
        content: text,
        codeMeta: { language: codeLang },
      });
      return;
    }

    await sendEntry({ roomId, type: 'text', content: trimmed });
  };

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    if (!roomId) return;
    const detected = detectStructuredPaste(e);
    if (!detected) return;

    if (detected.kind === 'files') {
      e.preventDefault();
      setStagedFiles((prev) => [...prev, ...detected.files]);
      return;
    }

    if (detected.kind === 'code') {
      e.preventDefault();
      setMode('code');
      setCodeLang(detected.language);
      setText(detected.code);
      return;
    }

    if (detected.kind === 'link') {
      e.preventDefault();
      await sendEntry({
        roomId,
        type: 'link',
        content: detected.url,
        linkMeta: { url: detected.url, domain: detected.domain },
      });
      return;
    }

    if (detected.kind === 'checklist') {
      e.preventDefault();
      await sendEntry({
        roomId,
        type: 'checklist',
        content: detected.items.map((i) => i.text).join('\n'),
        checklistItems: detected.items.map((i) => ({ id: generateId(), ...i })),
      });
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      setStagedFiles((prev) => [...prev, ...files]);
    }
    e.target.value = '';
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && mode === 'text') {
      e.preventDefault();
      void handleSend();
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && mode === 'code') {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <footer
      className="vault-chrome shrink-0 border-t px-3 pt-2.5 md:px-4"
      style={{
        backgroundColor: 'var(--vault-sidebar-bg)',
        borderColor: 'var(--vault-border)',
        paddingBottom: keyboardOpen
          ? '0px'
          : 'max(8px, env(safe-area-inset-bottom, 0px))',
      }}
    >
      {uploadError && (
        <div
          role="alert"
          className="mb-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--vault-danger-soft)',
            borderColor: 'var(--vault-danger)',
            color: 'var(--vault-text-primary)',
          }}
        >
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss upload error"
            className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {stagedFiles.length > 0 && (
        <div className="mb-2.5 flex flex-wrap items-center gap-2">
          {stagedFiles.map((file, idx) => (
            <StagedFilePreview
              key={`${file.name}-${file.size}-${idx}`}
              file={file}
              onRemove={() => setStagedFiles((prev) => prev.filter((_, i) => i !== idx))}
            />
          ))}
        </div>
      )}

      {mode === 'code' && (
        <div className="mb-2 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span style={{ color: 'var(--vault-accent)' }}>Code Mode</span>
            <select
              value={codeLang}
              onChange={(e) => setCodeLang(e.target.value)}
              className="rounded px-2 py-0.5 text-xs outline-none"
              style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
            >
              <option value="typescript">TypeScript</option>
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="json">JSON</option>
              <option value="sql">SQL</option>
              <option value="bash">Bash</option>
              <option value="plaintext">Plain Text</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setMode('text')}
            className="vault-interactive text-xs hover:underline"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            Switch to text
          </button>
        </div>
      )}

      <div className="flex items-end gap-1.5 md:gap-2">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFileChange}
        />

        <button
          type="button"
          disabled={!roomId}
          onClick={() => imageInputRef.current?.click()}
          aria-label="Upload image"
          title="Upload image"
          className="vault-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/5 disabled:opacity-40 active:scale-95"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        <button
          type="button"
          disabled={!roomId}
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach file"
          title="Attach file"
          className="vault-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/5 disabled:opacity-40 active:scale-95"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          <Paperclip className="h-5 w-5" />
        </button>

        <button
          type="button"
          disabled={!roomId}
          onClick={() => setMode((m) => (m === 'code' ? 'text' : 'code'))}
          aria-label="Toggle code mode"
          title="Code mode"
          className="vault-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/5 disabled:opacity-40 active:scale-95"
          style={{ color: mode === 'code' ? 'var(--vault-accent)' : 'var(--vault-text-muted)' }}
        >
          <Code2 className="h-5 w-5" />
        </button>

        <textarea
          ref={textareaRef}
          rows={mode === 'code' ? 4 : 1}
          disabled={!roomId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="Write a note…"
          aria-label="Message input"
          className={`vault-composer-input vault-selectable-text max-h-40 min-h-[44px] flex-1 resize-none rounded-xl px-3.5 py-2.5 text-base outline-none ${
            mode === 'code' ? 'font-mono' : ''
          }`}
          style={{
            backgroundColor: 'var(--vault-surface-elevated)',
            color: 'var(--vault-text-primary)',
          }}
        />
        <button
          type="button"
          disabled={!roomId || (!text.trim() && stagedFiles.length === 0)}
          onClick={handleSend}
          aria-label="Send entry"
          className={`vault-interactive vault-send-button flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition-[transform,opacity] duration-200 disabled:opacity-40 ${
            text.trim() || stagedFiles.length > 0 ? 'has-content' : ''
          }`}
          style={{ backgroundColor: 'var(--vault-accent)' }}
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </footer>
  );
}
