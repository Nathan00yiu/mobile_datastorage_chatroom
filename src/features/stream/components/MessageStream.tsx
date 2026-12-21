import { Check, Copy, Download, FileText, Pencil, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getRepositories } from '@/data/repositories/container';
import type { StoredBlob } from '@/data/repositories/types';
import { useStreamStore, type StreamEntry } from '@/features/stream/store';

function formatTime(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentItem({
  attachmentId,
  onPreviewImage,
}: {
  attachmentId: string;
  onPreviewImage: (url: string, filename: string) => void;
}) {
  const [blobRecord, setBlobRecord] = useState<StoredBlob | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    void getRepositories()
      .blobs.getBlob(attachmentId)
      .then((rec) => {
        if (!active || !rec) return;
        createdUrl = URL.createObjectURL(rec.data);
        setBlobRecord(rec);
        setObjectUrl(createdUrl);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [attachmentId]);

  if (!blobRecord || !objectUrl) {
    return (
      <div className="my-1 rounded-lg bg-black/20 px-3 py-2 text-xs opacity-70">
        Loading attachment...
      </div>
    );
  }

  const { meta } = blobRecord;

  if (meta.mimeType.startsWith('image/')) {
    return (
      <button
        type="button"
        onClick={() => onPreviewImage(objectUrl, meta.filename)}
        className="vault-interactive my-1 block overflow-hidden rounded-lg"
      >
        <img
          src={objectUrl}
          alt={meta.filename}
          className="max-h-64 max-w-full rounded-lg object-contain"
        />
      </button>
    );
  }

  if (meta.mimeType.startsWith('video/')) {
    return (
      <video
        src={objectUrl}
        controls
        className="my-1 max-h-64 max-w-full rounded-lg"
      />
    );
  }

  if (meta.mimeType.startsWith('audio/')) {
    return <audio src={objectUrl} controls className="my-1 max-w-full" />;
  }

  return (
    <a
      href={objectUrl}
      download={meta.filename}
      className="vault-interactive my-1 flex items-center gap-2.5 rounded-lg bg-black/20 px-3 py-2 transition-colors hover:bg-black/30"
    >
      <FileText className="h-5 w-5 shrink-0" style={{ color: 'var(--vault-accent)' }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium">{meta.filename}</p>
        <p className="text-[10px]" style={{ color: 'var(--vault-text-muted)' }}>
          {formatBytes(meta.size)}
        </p>
      </div>
      <Download className="h-4 w-4 shrink-0" style={{ color: 'var(--vault-text-muted)' }} />
    </a>
  );
}

function EntryBubble({
  entry,
  onPreviewImage,
}: {
  entry: StreamEntry;
  onPreviewImage: (url: string, filename: string) => void;
}) {
  const updateEntry = useStreamStore((s) => s.updateEntry);
  const deleteEntry = useStreamStore((s) => s.deleteEntry);
  const editingEntryId = useStreamStore((s) => s.editingEntryId);
  const setEditingEntryId = useStreamStore((s) => s.setEditingEntryId);

  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(entry.content);
  const isEditing = editingEntryId === entry.id;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(entry.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Fallback handled in Phase 3 clipboard utility
    }
  };

  const handleSaveEdit = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    await updateEntry(entry.id, { content: trimmed });
  };

  return (
    <div className="vault-bubble-container group flex justify-end px-4 py-1">
      <div
        className="relative max-w-[78%] rounded-xl px-3.5 py-2 shadow-sm"
        style={{
          backgroundColor: 'var(--vault-bubble-out)',
          opacity: entry.optimisticStatus === 'pending' ? 0.8 : 1,
        }}
      >
        <div
          className="mb-1 flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy entry"
            className="vault-interactive rounded p-1 hover:bg-black/20"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(entry.content);
              setEditingEntryId(entry.id);
            }}
            aria-label="Edit entry"
            className="vault-interactive rounded p-1 hover:bg-black/20"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => deleteEntry(entry.id)}
            aria-label="Delete entry"
            className="vault-interactive rounded p-1 hover:bg-black/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {entry.attachmentIds.length > 0 && (
          <div className="mb-1.5 space-y-1">
            {entry.attachmentIds.map((attId) => (
              <AttachmentItem
                key={attId}
                attachmentId={attId}
                onPreviewImage={onPreviewImage}
              />
            ))}
          </div>
        )}

        {isEditing ? (
          <div className="flex flex-col gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              className="vault-selectable-text w-full rounded bg-black/20 p-2 text-sm outline-none"
              style={{ color: 'var(--vault-text-primary)' }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingEntryId(null)}
                className="vault-interactive rounded px-2 py-1 text-xs"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="vault-interactive rounded px-2.5 py-1 text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--vault-accent)' }}
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <p className="vault-selectable-text whitespace-pre-wrap break-words text-sm leading-relaxed">
            {entry.content}
          </p>
        )}

        <div
          className="mt-1 flex items-center justify-end gap-2 text-[11px]"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          {entry.optimisticStatus === 'failed' && (
            <span className="text-red-400">Failed to save</span>
          )}
          <span>{formatTime(entry.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

export function MessageStream({
  roomName,
  roomWallpaperColor,
  roomWallpaperImage,
}: {
  roomName: string;
  roomWallpaperColor?: string | null;
  roomWallpaperImage?: string | null;
}) {
  const entries = useStreamStore((s) => s.entries);
  const isLoading = useStreamStore((s) => s.isLoading);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [lightbox, setLightbox] = useState<{ url: string; filename: string } | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'instant' });
  }, [entries.length]);

  const wallpaperStyle =
    roomWallpaperColor || roomWallpaperImage
      ? {
          ...(roomWallpaperColor ? { backgroundColor: roomWallpaperColor } : {}),
          ...(roomWallpaperImage
            ? {
                backgroundImage: `url("${roomWallpaperImage}")`,
                backgroundSize: 'cover',
                backgroundRepeat: 'no-repeat',
              }
            : {}),
        }
      : undefined;

  if (isLoading && entries.length === 0) {
    return (
      <div
        className="vault-wallpaper flex flex-1 items-center justify-center"
        style={wallpaperStyle}
      >
        <span className="text-sm" style={{ color: 'var(--vault-text-muted)' }}>
          Loading {roomName}...
        </span>
      </div>
    );
  }

  return (
    <>
      <div
        className="vault-wallpaper vault-scroll-pane flex-1 overflow-y-auto py-4"
        style={wallpaperStyle}
      >
        {entries.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--vault-text-primary)' }}>
              {roomName} is empty
            </p>
            <p className="text-xs" style={{ color: 'var(--vault-text-muted)' }}>
              Send a note, image, or file below to store it locally in IndexedDB.
            </p>
          </div>
        ) : (
          entries.map((entry) => (
            <EntryBubble
              key={entry.id}
              entry={entry}
              onPreviewImage={(url, filename) => setLightbox({ url, filename })}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="mb-3 flex w-full max-w-4xl items-center justify-between text-white">
            <span className="truncate text-sm font-medium">{lightbox.filename}</span>
            <div className="flex items-center gap-2">
              <a
                href={lightbox.url}
                download={lightbox.filename}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs hover:bg-white/25"
              >
                <Download className="h-4 w-4" />
                Download
              </a>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close image preview"
                className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <img
            src={lightbox.url}
            alt={lightbox.filename}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
}
