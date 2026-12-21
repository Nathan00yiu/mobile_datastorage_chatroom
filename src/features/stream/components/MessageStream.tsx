import { useVirtualizer } from '@tanstack/react-virtual';
import { Check, Copy, ExternalLink, Pencil, Pin, Star, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useRoomsStore } from '@/features/rooms/store';
import { useStreamStore, type StreamEntry } from '@/features/stream/store';
import { useThemeStore } from '@/features/theme/store';
import { copyTextToClipboard } from '@/utils/clipboard';
import { CodeBlockView } from './CodeBlockView';
import { MediaAttachmentView } from './MediaAttachmentView';

function formatTime(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function estimateEntryHeight(entry: StreamEntry): number {
  if (entry.type === 'code') {
    const lines = Math.min(20, entry.content.split('\n').length);
    return 72 + lines * 20;
  }
  if (entry.type === 'media') return 220;
  if (entry.type === 'checklist') {
    return 72 + (entry.checklistItems?.length ?? 1) * 28;
  }
  if (entry.type === 'link') return 118;
  const lineEstimate = Math.max(1, Math.ceil(entry.content.length / 48));
  return 56 + lineEstimate * 22;
}

function EntryBubble({
  entry,
  originRoomLabel,
  isHighlighted,
  onRequestDelete,
}: {
  entry: StreamEntry;
  originRoomLabel?: string;
  isHighlighted?: boolean;
  onRequestDelete: (entry: StreamEntry) => void;
}) {
  const updateEntry = useStreamStore((s) => s.updateEntry);
  const editingEntryId = useStreamStore((s) => s.editingEntryId);
  const setEditingEntryId = useStreamStore((s) => s.setEditingEntryId);

  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(entry.content);
  const [editingLinkTitle, setEditingLinkTitle] = useState(false);
  const [linkTitleDraft, setLinkTitleDraft] = useState(entry.linkMeta?.title ?? '');
  const isEditing = editingEntryId === entry.id;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(entry.content);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    }
  };

  const handleSaveEdit = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    await updateEntry(entry.id, { content: trimmed });
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    if (!entry.checklistItems) return;
    const nextItems = entry.checklistItems.map((it) =>
      it.id === itemId ? { ...it, done: !it.done } : it,
    );
    await updateEntry(entry.id, { checklistItems: nextItems });
  };

  const handleSaveLinkTitle = async () => {
    if (!entry.linkMeta) return;
    await updateEntry(entry.id, {
      linkMeta: { ...entry.linkMeta, title: linkTitleDraft.trim() || undefined },
    });
    setEditingLinkTitle(false);
  };

  return (
    <div className="vault-bubble-container group flex justify-end px-4 py-1">
      <div
        className="relative max-w-[82%] rounded-xl px-3.5 py-2 shadow-sm transition-shadow md:max-w-[72%]"
        style={{
          backgroundColor: 'var(--vault-bubble-out)',
          opacity: entry.optimisticStatus === 'pending' ? 0.8 : 1,
          boxShadow: isHighlighted ? '0 0 0 2px var(--vault-accent)' : undefined,
        }}
      >
        <div className="mb-1 flex items-center justify-between gap-3">
          {originRoomLabel ? (
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.22)',
                color: 'var(--vault-text-primary)',
              }}
            >
              {originRoomLabel}
            </span>
          ) : (
            <span />
          )}

          <div
            className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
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
              onClick={() => updateEntry(entry.id, { isStarred: !entry.isStarred })}
              aria-label={entry.isStarred ? 'Unstar entry' : 'Star entry'}
              className="vault-interactive rounded p-1 hover:bg-black/20"
              style={{ color: entry.isStarred ? '#facc15' : undefined }}
            >
              <Star className="h-3.5 w-3.5" fill={entry.isStarred ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => updateEntry(entry.id, { isPinned: !entry.isPinned })}
              aria-label={entry.isPinned ? 'Unpin entry' : 'Pin entry'}
              className="vault-interactive rounded p-1 hover:bg-black/20"
              style={{ color: entry.isPinned ? 'var(--vault-accent)' : undefined }}
            >
              <Pin className="h-3.5 w-3.5" />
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
              onClick={() => onRequestDelete(entry)}
              aria-label="Delete entry"
              className="vault-interactive rounded p-1 hover:bg-black/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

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
        ) : entry.type === 'code' ? (
          <CodeBlockView
            code={entry.content}
            language={entry.codeMeta?.language}
            filename={entry.codeMeta?.filename}
          />
        ) : entry.type === 'link' && entry.linkMeta ? (
          <div className="space-y-1.5">
            <a
              href={entry.linkMeta.url}
              target="_blank"
              rel="noopener noreferrer"
              className="vault-interactive flex items-start justify-between gap-2 rounded-lg bg-black/20 p-2.5 hover:bg-black/30"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">
                  {entry.linkMeta.title || entry.linkMeta.domain || entry.linkMeta.url}
                </p>
                <p className="truncate text-[11px]" style={{ color: 'var(--vault-text-muted)' }}>
                  {entry.linkMeta.url}
                </p>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
            </a>
            {editingLinkTitle ? (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={linkTitleDraft}
                  onChange={(e) => setLinkTitleDraft(e.target.value)}
                  placeholder="Custom link title..."
                  className="flex-1 rounded bg-black/20 px-2 py-1 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveLinkTitle}
                  className="vault-interactive rounded px-2 py-1 text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--vault-accent)' }}
                >
                  Save
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setLinkTitleDraft(entry.linkMeta?.title ?? '');
                  setEditingLinkTitle(true);
                }}
                className="vault-interactive text-[11px] hover:underline"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                Edit link title
              </button>
            )}
          </div>
        ) : entry.type === 'checklist' && entry.checklistItems ? (
          <div className="space-y-1.5">
            {entry.checklistItems.map((item) => (
              <label
                key={item.id}
                className="vault-interactive flex cursor-pointer items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => void handleToggleChecklistItem(item.id)}
                  className="h-4 w-4 accent-emerald-500"
                />
                <span
                  className="vault-selectable-text"
                  style={{
                    textDecoration: item.done ? 'line-through' : 'none',
                    opacity: item.done ? 0.65 : 1,
                  }}
                >
                  {item.text}
                </span>
              </label>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {entry.attachmentIds.length > 0 && (
              <div className="space-y-1.5">
                {entry.attachmentIds.map((attId) => (
                  <MediaAttachmentView key={attId} attachmentId={attId} />
                ))}
              </div>
            )}
            {entry.content && (
              <p className="vault-selectable-text whitespace-pre-wrap break-words text-sm leading-relaxed">
                {entry.content}
              </p>
            )}
          </div>
        )}

        <div
          className="mt-1 flex items-center justify-end gap-2 text-[11px]"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          {entry.isPinned && <Pin className="h-3 w-3" style={{ color: 'var(--vault-accent)' }} />}
          {entry.isStarred && <Star className="h-3 w-3 text-yellow-400" fill="currentColor" />}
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
  queryRoomIds,
  highlightedEntryId,
}: {
  roomName: string;
  queryRoomIds: string[];
  highlightedEntryId?: string | null;
}) {
  const entries = useStreamStore((s) => s.entries);
  const hasMore = useStreamStore((s) => s.hasMore);
  const isLoading = useStreamStore((s) => s.isLoading);
  const loadOlder = useStreamStore((s) => s.loadOlder);
  const deleteEntry = useStreamStore((s) => s.deleteEntry);

  const [deletingEntry, setDeletingEntry] = useState<StreamEntry | null>(null);

  const includeDescendants = useRoomsStore((s) => s.includeDescendants);
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const roomsById = useRoomsStore((s) => s.roomsById);
  const themes = useThemeStore((s) => s.themes);
  const activeThemeId = useThemeStore((s) => s.activeThemeId);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevLengthRef = useRef(0);
  const prevScrollHeightRef = useRef(0);

  const activeRoom = activeRoomId ? roomsById.get(activeRoomId) : undefined;
  const activeTheme = themes.find((t) => t.id === activeThemeId);
  const showOriginBadges = Boolean(includeDescendants && activeRoom && activeRoom.depth < 3);

  const customBgColor = activeRoom?.wallpaperColor ?? undefined;
  const customBgImage = activeRoom?.wallpaperImage ?? activeTheme?.wallpaperImage ?? null;
  const wallpaperStyle =
    customBgColor || customBgImage
      ? {
          backgroundColor: customBgColor ?? 'var(--vault-wallpaper-tint)',
          backgroundImage: customBgImage
            ? `url(${customBgImage})`
            : 'radial-gradient(var(--vault-border) 1px, transparent 1px)',
          backgroundSize: customBgImage ? 'cover' : '20px 20px',
          backgroundPosition: customBgImage ? 'center' : undefined,
        }
      : undefined;

  const virtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: (index) => {
      const entry = entries[index];
      return entry ? estimateEntryHeight(entry) : 72;
    },
    overscan: 8,
    getItemKey: (index) => entries[index]?.id ?? index,
  });

  // Scroll to bottom on room switch / new message, or preserve position on prepend
  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const prevLen = prevLengthRef.current;
    const nextLen = entries.length;

    if (nextLen > prevLen && prevLen > 0 && prevScrollHeightRef.current > 0) {
      const delta = el.scrollHeight - prevScrollHeightRef.current;
      if (el.scrollTop < 120 && delta > 0) {
        el.scrollTop += delta;
      } else {
        virtualizer.scrollToIndex(nextLen - 1, { align: 'end' });
      }
    } else if (nextLen > 0 && prevLen === 0) {
      virtualizer.scrollToIndex(nextLen - 1, { align: 'end' });
    }

    prevLengthRef.current = nextLen;
    prevScrollHeightRef.current = el.scrollHeight;
  }, [entries.length, virtualizer]);

  // Scroll to highlighted entry when jumping from SearchDrawer
  useEffect(() => {
    if (!highlightedEntryId) return;
    const idx = entries.findIndex((e) => e.id === highlightedEntryId);
    if (idx >= 0) {
      virtualizer.scrollToIndex(idx, { align: 'center' });
    }
  }, [highlightedEntryId, entries, virtualizer]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    prevScrollHeightRef.current = el.scrollHeight;
    if (el.scrollTop < 240 && hasMore && !isLoading) {
      void loadOlder(queryRoomIds);
    }
  };

  if (isLoading && entries.length === 0) {
    return (
      <div className="vault-wallpaper flex flex-1 items-center justify-center">
        <span className="text-sm" style={{ color: 'var(--vault-text-muted)' }}>
          Loading {roomName}...
        </span>
      </div>
    );
  }

  return (
    <>
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        style={wallpaperStyle}
        className="vault-wallpaper vault-scroll-pane flex-1 overflow-y-auto py-4"
      >
        {entries.length > 0 && (
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((vItem) => {
              const entry = entries[vItem.index];
              if (!entry) return null;
              const originRoom = showOriginBadges ? roomsById.get(entry.roomId) : undefined;
              const originLabel = originRoom ? `${originRoom.icon} ${originRoom.name}` : undefined;

              return (
                <div
                  key={vItem.key}
                  data-index={vItem.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${vItem.start}px)`,
                  }}
                >
                  <EntryBubble
                    entry={entry}
                    originRoomLabel={originLabel}
                    isHighlighted={entry.id === highlightedEntryId}
                    onRequestDelete={setDeletingEntry}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {deletingEntry && (
        <ConfirmDialog
          title="Delete Message"
          message="Are you sure you want to delete this message from your vault?"
          onCancel={() => setDeletingEntry(null)}
          onConfirm={() => {
            const targetId = deletingEntry.id;
            setDeletingEntry(null);
            void deleteEntry(targetId);
          }}
        />
      )}
    </>
  );
}
