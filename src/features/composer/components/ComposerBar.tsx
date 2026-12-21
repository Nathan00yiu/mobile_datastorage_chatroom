import { FileText, Image as ImageIcon, Paperclip, SendHorizontal, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { getRepositories } from '@/data/repositories/container';
import { useStreamStore } from '@/features/stream/store';

interface StagedFile {
  localId: string;
  file: File;
  previewUrl: string | null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ComposerBar({ roomId }: { roomId: string | null }) {
  const sendEntry = useStreamStore((s) => s.sendEntry);
  const [text, setText] = useState('');
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      for (const item of staged) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, [staged]);

  const stageFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    const next: StagedFile[] = list.map((file) => ({
      localId: `${file.name}_${file.size}_${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));
    setStaged((prev) => [...prev, ...next]);
  };

  const removeStaged = (localId: string) => {
    setStaged((prev) => {
      const target = prev.find((p) => p.localId === localId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.localId !== localId);
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      stageFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      stageFiles(files);
    }
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!roomId) return;
    if (e.dataTransfer.files?.length > 0) {
      stageFiles(e.dataTransfer.files);
    }
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    if ((!trimmed && staged.length === 0) || !roomId || isSending) return;

    setIsSending(true);
    const filesToUpload = [...staged];
    setText('');
    setStaged([]);

    try {
      const attachmentIds: string[] = [];
      for (const item of filesToUpload) {
        const meta = await getRepositories().blobs.saveFile(item.file);
        attachmentIds.push(meta.id);
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }

      const fallbackCaption =
        filesToUpload.length === 1
          ? `📎 ${filesToUpload[0]!.file.name}`
          : `📎 ${filesToUpload.length} attachments`;

      await sendEntry({
        roomId,
        type: attachmentIds.length > 0 ? 'media' : 'text',
        content: trimmed || fallbackCaption,
        attachmentIds,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const canSend = Boolean(roomId) && (Boolean(text.trim()) || staged.length > 0) && !isSending;

  return (
    <footer
      onDragOver={(e) => {
        e.preventDefault();
        if (roomId) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className="vault-chrome border-t px-3 pt-2.5 transition-colors"
      style={{
        backgroundColor: isDragging ? 'var(--vault-surface-elevated)' : 'var(--vault-sidebar-bg)',
        borderColor: 'var(--vault-border)',
        paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {staged.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {staged.map((item) => (
            <div
              key={item.localId}
              className="relative flex items-center gap-2 rounded-xl border p-1.5 pr-7"
              style={{
                backgroundColor: 'var(--vault-surface-elevated)',
                borderColor: 'var(--vault-border)',
              }}
            >
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="h-12 w-12 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-black/20">
                  <FileText className="h-5 w-5" style={{ color: 'var(--vault-accent)' }} />
                </div>
              )}
              <div className="max-w-[140px] min-w-0">
                <p className="truncate text-xs font-medium">{item.file.name}</p>
                <p className="text-[10px]" style={{ color: 'var(--vault-text-muted)' }}>
                  {formatBytes(item.file.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeStaged(item.localId)}
                aria-label={`Remove ${item.file.name}`}
                className="vault-interactive absolute top-1 right-1 rounded-full p-0.5 hover:bg-black/30"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-end gap-1.5">
        <button
          type="button"
          disabled={!roomId}
          onClick={() => fileInputRef.current?.click()}
          title="Attach file"
          aria-label="Attach file"
          className="vault-interactive flex h-11 w-10 shrink-0 items-center justify-center rounded-xl transition-opacity hover:opacity-80 disabled:opacity-40"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          <Paperclip className="h-5 w-5" />
        </button>

        <button
          type="button"
          disabled={!roomId}
          onClick={() => imageInputRef.current?.click()}
          title="Attach image or video"
          aria-label="Attach image or video"
          className="vault-interactive flex h-11 w-10 shrink-0 items-center justify-center rounded-xl transition-opacity hover:opacity-80 disabled:opacity-40"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          <ImageIcon className="h-5 w-5" />
        </button>

        <textarea
          rows={1}
          disabled={!roomId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={
            roomId
              ? 'Type a message, paste screenshot, or drop files...'
              : 'Select a room first'
          }
          className="vault-selectable-text max-h-36 min-h-[44px] flex-1 resize-none rounded-xl px-4 py-2.5 text-sm outline-none"
          style={{
            backgroundColor: 'var(--vault-surface-elevated)',
            color: 'var(--vault-text-primary)',
          }}
        />

        <button
          type="button"
          disabled={!canSend}
          onClick={handleSend}
          aria-label="Send entry"
          className="vault-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40"
          style={{ backgroundColor: 'var(--vault-accent)' }}
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </footer>
  );
}
