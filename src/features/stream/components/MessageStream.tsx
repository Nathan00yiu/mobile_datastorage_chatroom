import { useVirtualizer } from '@tanstack/react-virtual';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Pencil,
  Pin,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useRoomsStore } from '@/features/rooms/store';
import { useStreamStore, type StreamEntry } from '@/features/stream/store';
import { useThemeStore } from '@/features/theme/store';
import { copyTextToClipboard } from '@/utils/clipboard';
import { CodeBlockView } from './CodeBlockView';
import { MediaAttachmentView } from './MediaAttachmentView';

function formatTime(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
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
  isContextFocused,
  onLongPress,
  onDismissContextMenu,
  onRequestDelete,
}: {
  entry: StreamEntry;
  originRoomLabel?: string;
  isHighlighted?: boolean;
  isContextFocused: boolean;
  onLongPress: (entry: StreamEntry, rect: DOMRect) => void;
  onDismissContextMenu: () => void;
  onRequestDelete: (entry: StreamEntry) => void;
}) {
  const updateEntry = useStreamStore((s) => s.updateEntry);
  const editingEntryId = useStreamStore((s) => s.editingEntryId);
  const setEditingEntryId = useStreamStore((s) => s.setEditingEntryId);

  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(entry.content);
  const [editingLinkTitle, setEditingLinkTitle] = useState(false);
  const [linkTitleDraft, setLinkTitleDraft] = useState(entry.linkMeta?.title ?? '');
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const isEditing = editingEntryId === entry.id;

  useEffect(() => {
    return () => {
      if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (editingEntryId === entry.id) setDraft(entry.content);
  }, [editingEntryId, entry.content, entry.id]);

  const cancelLongPress = () => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    cancelLongPress();
    longPressTriggeredRef.current = false;
    pressStartRef.current = { x: event.clientX, y: event.clientY };
    const bubble = event.currentTarget;
    pressTimerRef.current = setTimeout(() => {
      pressTimerRef.current = null;
      longPressTriggeredRef.current = true;
      if (typeof navigator !== 'undefined') navigator.vibrate?.(10);
      onLongPress(entry, bubble.getBoundingClientRect());
    }, 420);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = pressStartRef.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
      cancelLongPress();
    }
  };

  const handlePointerUp = () => {
    if (!longPressTriggeredRef.current) cancelLongPress();
  };

  const handleBubbleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isContextFocused) onDismissContextMenu();
  };

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(entry.content);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1200);
    }
  };

  const handleSaveEdit = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    await updateEntry(entry.id, { content: trimmed });
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    if (!entry.checklistItems) return;
    const nextItems = entry.checklistItems.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it));
    await updateEntry(entry.id, { checklistItems: nextItems });
  };

  const handleSaveLinkTitle = async () => {
    if (!entry.linkMeta) return;
    await updateEntry(entry.id, {
      linkMeta: {
        ...entry.linkMeta,
        title: linkTitleDraft.trim() || undefined,
      },
    });
    setEditingLinkTitle(false);
  };

  return (
    <div className="vault-bubble-container group flex justify-end px-4 py-1">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(event) => {
          event.preventDefault();
          onLongPress(entry, event.currentTarget.getBoundingClientRect());
        }}
        onClick={handleBubbleClick}
        className={`vault-message-bubble relative max-w-[85%] rounded-2xl px-3.5 py-2.5 transition-transform md:max-w-[72%] ${
          isContextFocused ? 'vault-message-bubble-focused' : ''
        } ${entry.optimisticStatus === 'pending' ? 'vault-message-pop' : ''} ${
          isContextFocused ? 'scale-[0.98]' : ''
        }`}
        style={{
          backgroundColor: 'var(--vault-bubble-out)',
          opacity: entry.optimisticStatus === 'pending' ? 0.8 : 1,
          boxShadow: isHighlighted ? '0 0 0 2px var(--vault-accent)' : undefined,
          transform: isContextFocused ? 'scale(0.98)' : undefined,
        }}
      >
        {originRoomLabel && (
          <div className="mb-1.5 flex items-center">
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.24)',
                color: 'var(--vault-text-primary)',
              }}
            >
              {originRoomLabel}
            </span>
          </div>
        )}

        <div
          className="vault-bubble-actions absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded-xl border px-1 py-0.5 shadow-lg"
          style={{
            backgroundColor: 'var(--vault-surface-elevated)',
            borderColor: 'var(--vault-border)',
            color: 'var(--vault-text-muted)',
          }}
        >
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy entry"
            title="Copy"
            className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10"
          >
            {copied ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--vault-accent)' }} /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => updateEntry(entry.id, { isStarred: !entry.isStarred })}
            aria-label={entry.isStarred ? 'Unstar entry' : 'Star entry'}
            title={entry.isStarred ? 'Unstar' : 'Star'}
            className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10"
            style={{ color: entry.isStarred ? '#facc15' : undefined }}
          >
            <Star className="h-3.5 w-3.5" fill={entry.isStarred ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(entry.content);
              setEditingEntryId(entry.id);
            }}
            aria-label="Edit entry"
            title="Edit"
            className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRequestDelete(entry)}
            aria-label="Delete entry"
            title="Delete"
            className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10"
            style={{ color: 'var(--vault-danger)' }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {isEditing ? (
          <div className="flex flex-col gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setEditingEntryId(null);
                } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void handleSaveEdit();
                }
              }}
              rows={3}
              aria-label="Edit message content"
              className="vault-selectable-text w-full rounded-lg bg-black/25 p-2.5 text-sm outline-none"
              style={{ color: 'var(--vault-text-primary)' }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingEntryId(null)}
                className="vault-interactive min-h-11 min-w-11 rounded px-3 py-1 text-xs"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="vault-interactive min-h-11 min-w-11 rounded px-3 py-1 text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--vault-accent)' }}
              >
                Save
              </button>
            </div>
          </div>
        ) : entry.type === 'code' ? (
          <CodeBlockView code={entry.content} language={entry.codeMeta?.language} filename={entry.codeMeta?.filename} />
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
                <p className="vault-link-url truncate text-[11px]" style={{ color: 'var(--vault-text-muted)' }}>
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
                  className="min-h-11 flex-1 rounded bg-black/20 px-2 py-1 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveLinkTitle}
                  className="vault-interactive min-h-11 min-w-11 rounded px-3 py-1 text-xs font-medium text-white"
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
                className="vault-interactive min-h-11 text-[11px] hover:underline"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                Edit link title
              </button>
            )}
          </div>
        ) : entry.type === 'checklist' && entry.checklistItems ? (
          <div className="space-y-1.5">
            {entry.checklistItems.map((item) => (
              <label key={item.id} className="vault-interactive flex cursor-pointer items-center gap-2 text-sm">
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
          {entry.optimisticStatus === 'failed' && <span className="text-red-400">Failed to save</span>}
          <span className="vault-message-time">{formatTime(entry.createdAt)}</span>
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
  const filter = useStreamStore((s) => s.filter);
  const streamError = useStreamStore((s) => s.error);
  const loadStream = useStreamStore((s) => s.loadStream);
  const loadOlder = useStreamStore((s) => s.loadOlder);
  const setFilter = useStreamStore((s) => s.setFilter);
  const clearError = useStreamStore((s) => s.clearError);
  const deleteEntry = useStreamStore((s) => s.deleteEntry);
  const updateEntry = useStreamStore((s) => s.updateEntry);
  const setEditingEntryId = useStreamStore((s) => s.setEditingEntryId);

  const [deletingEntry, setDeletingEntry] = useState<StreamEntry | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    entry: StreamEntry;
    left: number;
    top: number;
    originX: number;
    originY: number;
    isClosing?: boolean;
  } | null>(null);
  const [copyToast, setCopyToast] = useState(false);
  const [copyToastLeaving, setCopyToastLeaving] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contextCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRaf1Ref = useRef<number | null>(null);
  const scrollRaf2Ref = useRef<number | null>(null);

  const includeDescendants = useRoomsStore((s) => s.includeDescendants);
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const roomsById = useRoomsStore((s) => s.roomsById);
  const themes = useThemeStore((s) => s.themes);
  const activeThemeId = useThemeStore((s) => s.activeThemeId);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevScrollHeightRef = useRef(0);
  const streamKey = `${activeRoomId ?? ''}:${queryRoomIds.join(',')}:${filter}`;
  const previousStreamKeyRef = useRef(streamKey);
  const pendingInitialScrollRef = useRef(true);
  const sawStreamLoadingRef = useRef(entries.length > 0 && !isLoading);
  const previousEntriesRef = useRef<{
    streamKey: string;
    firstId?: string;
    lastId?: string;
    length: number;
  }>({ streamKey, length: 0 });
  const userScrolledUpRef = useRef(false);
  const programmaticScrollRef = useRef(false);

  const activeRoom = activeRoomId ? roomsById.get(activeRoomId) : undefined;
  const activeTheme = themes.find((t) => t.id === activeThemeId);
  const showOriginBadges = Boolean(includeDescendants && activeRoom && activeRoom.depth < 3);
  const hasEntries = entries.length > 0;
  const dismissContextMenu = useCallback(() => {
    setContextMenu((current) =>
      current && !current.isClosing ? { ...current, isClosing: true } : current,
    );
    if (contextCloseTimerRef.current) clearTimeout(contextCloseTimerRef.current);
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160;
    contextCloseTimerRef.current = setTimeout(() => {
      contextCloseTimerRef.current = null;
      setContextMenu(null);
    }, delay);
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissContextMenu();
    };
    window.addEventListener('keydown', dismissOnEscape);
    return () => window.removeEventListener('keydown', dismissOnEscape);
  }, [contextMenu, dismissContextMenu]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (contextCloseTimerRef.current) clearTimeout(contextCloseTimerRef.current);
      if (scrollRaf1Ref.current !== null) cancelAnimationFrame(scrollRaf1Ref.current);
      if (scrollRaf2Ref.current !== null) cancelAnimationFrame(scrollRaf2Ref.current);
    };
  }, []);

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

  const scrollToLatest = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    if (scrollRaf1Ref.current !== null) cancelAnimationFrame(scrollRaf1Ref.current);
    if (scrollRaf2Ref.current !== null) cancelAnimationFrame(scrollRaf2Ref.current);

    programmaticScrollRef.current = true;
    userScrolledUpRef.current = false;
    el.scrollTop = el.scrollHeight;

    scrollRaf1Ref.current = requestAnimationFrame(() => {
      scrollRaf1Ref.current = null;
      if (!userScrolledUpRef.current) {
        const current = scrollContainerRef.current;
        if (current) current.scrollTop = current.scrollHeight;
      }
      scrollRaf2Ref.current = requestAnimationFrame(() => {
        scrollRaf2Ref.current = null;
        programmaticScrollRef.current = false;
      });
    });
  }, []);

  useLayoutEffect(() => {
    if (previousStreamKeyRef.current === streamKey) return;
    previousStreamKeyRef.current = streamKey;
    pendingInitialScrollRef.current = true;
    sawStreamLoadingRef.current = false;
    userScrolledUpRef.current = false;
  }, [streamKey]);

  // Wait for the new query to finish before pinning, so a room switch cannot pin stale entries.
  useLayoutEffect(() => {
    if (pendingInitialScrollRef.current && isLoading) {
      sawStreamLoadingRef.current = true;
      return;
    }

    const el = scrollContainerRef.current;
    if (!el) return;

    if (pendingInitialScrollRef.current) {
      if (!sawStreamLoadingRef.current) return;

      scrollToLatest();
      pendingInitialScrollRef.current = false;
      previousEntriesRef.current = {
        streamKey,
        firstId: entries[0]?.id,
        lastId: entries.at(-1)?.id,
        length: entries.length,
      };
      prevScrollHeightRef.current = el.scrollHeight;
      return;
    }

    if (isLoading) return;

    const previous = previousEntriesRef.current;
    if (previous.streamKey === streamKey && entries.length > previous.length) {
      const isPrepend =
        entries[0]?.id !== previous.firstId && entries.at(-1)?.id === previous.lastId;
      if (isPrepend) {
        const heightDelta = el.scrollHeight - prevScrollHeightRef.current;
        if (heightDelta > 0) el.scrollTop += heightDelta;
      } else if (entries.at(-1)?.id !== previous.lastId && !userScrolledUpRef.current) {
        scrollToLatest();
      }
    }

    previousEntriesRef.current = {
      streamKey,
      firstId: entries[0]?.id,
      lastId: entries.at(-1)?.id,
      length: entries.length,
    };
    prevScrollHeightRef.current = el.scrollHeight;
  }, [entries, isLoading, scrollToLatest, streamKey]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (!userScrolledUpRef.current) scrollToLatest();
    });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [hasEntries, scrollToLatest]);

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
    if (contextMenu) dismissContextMenu();
    if (!programmaticScrollRef.current) {
      const distanceFromBottom = el.scrollHeight - el.clientHeight - el.scrollTop;
      userScrolledUpRef.current = distanceFromBottom > 120;
    }
    prevScrollHeightRef.current = el.scrollHeight;
    if (el.scrollTop < 240 && hasMore && !isLoading) {
      void loadOlder(queryRoomIds);
    }
  };

  const handleLongPress = (entry: StreamEntry, rect: DOMRect) => {
    const menuWidth = 224;
    const menuHeight = 248;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const left = Math.min(
      Math.max(8, rect.left + rect.width / 2 - menuWidth / 2),
      Math.max(8, viewportWidth - menuWidth - 8),
    );
    const preferredTop = rect.top >= menuHeight + 12 ? rect.top - menuHeight - 8 : rect.bottom + 8;
    const top = Math.min(Math.max(8, preferredTop), Math.max(8, viewportHeight - menuHeight - 8));
    setContextMenu({
      entry,
      left,
      top,
      originX: rect.left + rect.width / 2 - left,
      originY: rect.top + rect.height / 2 - top,
    });
  };

  const handleMenuCopy = async () => {
    if (!contextMenu) return;
    const copied = await copyTextToClipboard(contextMenu.entry.content);
    dismissContextMenu();
    if (!copied) return;
    setCopyToast(true);
    setCopyToastLeaving(false);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setCopyToastLeaving(true);
      toastTimerRef.current = setTimeout(() => setCopyToast(false), 180);
    }, 1320);
  };

  if (isLoading && entries.length === 0) {
    return (
      <div
        role="status"
        aria-label={`Loading ${roomName}`}
        className="vault-wallpaper flex flex-1 flex-col justify-end gap-3 p-4"
      >
        {[58, 72, 46].map((widthPct, idx) => (
          <div key={idx} className="flex justify-end">
            <div
              className="h-14 animate-pulse rounded-2xl border"
              style={{
                width: `${widthPct}%`,
                maxWidth: '340px',
                backgroundColor: 'var(--vault-surface-elevated)',
                borderColor: 'var(--vault-border)',
              }}
            />
          </div>
        ))}
      </div>
    );
  }

  const filterEmptyTitle =
    filter === 'starred'
      ? 'No starred notes yet'
      : filter === 'code'
        ? 'No code snippets yet'
        : filter === 'media'
          ? 'No media attachments yet'
          : 'Nothing saved here yet';

  return (
    <>
      {streamError && (
        <div
          role="alert"
          className="vault-chrome flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2 text-xs"
          style={{
            backgroundColor: 'var(--vault-danger-soft)',
            borderColor: 'var(--vault-danger)',
            color: 'var(--vault-text-primary)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--vault-danger)' }} />
            <span className="truncate">{streamError}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void loadStream(queryRoomIds)}
              className="vault-interactive min-h-10 rounded-lg px-2.5 text-xs font-semibold underline"
              style={{ color: 'var(--vault-danger)' }}
            >
              Retry
            </button>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss stream error"
              className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        style={wallpaperStyle}
        className="vault-wallpaper vault-scroll-pane vault-no-scrollbar min-h-0 flex-1 overflow-y-auto py-4"
      >
        {entries.length === 0 && (
          <div className="flex h-full min-h-56 flex-col items-center justify-center px-8 text-center">
            <div
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--vault-surface-elevated)', color: 'var(--vault-accent)' }}
            >
              <MessageCircle className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold" style={{ color: 'var(--vault-text-primary)' }}>
              {filterEmptyTitle}
            </p>
            {filter !== 'all' ? (
              <>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed" style={{ color: 'var(--vault-text-muted)' }}>
                  No entries match the current filter in {roomName}.
                </p>
                <button
                  type="button"
                  onClick={() => void setFilter('all', queryRoomIds)}
                  className="vault-interactive mt-3 min-h-11 rounded-xl px-4 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--vault-accent)' }}
                >
                  Show all notes
                </button>
              </>
            ) : activeRoom && activeRoom.depth < 3 ? (
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed" style={{ color: 'var(--vault-text-muted)' }}>
                Write a note below to save it, or use the folder button above to create a sub-room.
              </p>
            ) : (
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed" style={{ color: 'var(--vault-text-muted)' }}>
                Write a note below to save it for later.
              </p>
            )}
          </div>
        )}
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
                    zIndex: contextMenu?.entry.id === entry.id ? 50 : undefined,
                  }}
                >
                  <EntryBubble
                    entry={entry}
                    originRoomLabel={originLabel}
                    isHighlighted={entry.id === highlightedEntryId}
                    isContextFocused={contextMenu?.entry.id === entry.id}
                    onLongPress={handleLongPress}
                    onDismissContextMenu={dismissContextMenu}
                    onRequestDelete={setDeletingEntry}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {contextMenu && (
        <>
          <div
            className={`vault-context-backdrop fixed inset-0 z-40 ${
              contextMenu.isClosing ? 'vault-context-backdrop-exit' : ''
            }`}
            aria-hidden="true"
            onClick={dismissContextMenu}
          />
          <div
            className={`vault-context-menu fixed z-[60] w-56 rounded-2xl border p-1.5 shadow-2xl ${
              contextMenu.isClosing ? 'vault-context-menu-exit' : ''
            }`}
            role="menu"
            aria-label="Message actions"
            style={{
              left: contextMenu.left,
              top: contextMenu.top,
              transformOrigin: `${contextMenu.originX}px ${contextMenu.originY}px`,
              backgroundColor: 'var(--vault-surface-elevated)',
              borderColor: 'var(--vault-border)',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              className="vault-context-menu-item vault-interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm active:bg-white/10"
              onClick={() => void handleMenuCopy()}
            >
              <Copy className="h-4 w-4" /> Copy
            </button>
            <button
              type="button"
              role="menuitem"
              className="vault-context-menu-item vault-interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm active:bg-white/10"
              onClick={() => {
                setEditingEntryId(contextMenu.entry.id);
                dismissContextMenu();
              }}
            >
              <Pencil className="h-4 w-4" /> Edit
            </button>
            <button
              type="button"
              role="menuitem"
              className="vault-context-menu-item vault-interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm active:bg-white/10"
              onClick={() => {
                void updateEntry(contextMenu.entry.id, {
                  isStarred: !contextMenu.entry.isStarred,
                });
                dismissContextMenu();
              }}
            >
              <Star className="h-4 w-4" fill={contextMenu.entry.isStarred ? 'currentColor' : 'none'} />
              {contextMenu.entry.isStarred ? 'Unstar' : 'Star'}
            </button>
            <div className="vault-context-menu-divider my-1.5 border-t" />
            <button
              type="button"
              role="menuitem"
              className="vault-context-menu-item vault-interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm active:bg-white/10"
              onClick={() => {
                void updateEntry(contextMenu.entry.id, {
                  isPinned: !contextMenu.entry.isPinned,
                });
                dismissContextMenu();
              }}
            >
              <Pin className="h-4 w-4" />
              {contextMenu.entry.isPinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              type="button"
              role="menuitem"
              className="vault-context-menu-item vault-interactive flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-red-400 active:bg-white/10"
              onClick={() => {
                setDeletingEntry(contextMenu.entry);
                dismissContextMenu();
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        </>
      )}

      {copyToast && (
        <div
          className={`vault-copy-toast fixed left-1/2 z-[70] rounded-full px-4 py-2 text-sm font-medium shadow-lg ${
            copyToastLeaving ? 'vault-copy-toast-exit' : ''
          }`}
        >
          Copied
        </div>
      )}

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
