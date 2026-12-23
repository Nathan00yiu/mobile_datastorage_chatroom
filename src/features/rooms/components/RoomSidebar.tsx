import {
  Archive,
  ChevronDown,
  ChevronRight,
  FolderInput,
  FolderPlus,
  MoreHorizontal,
  Palette,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { RoomLatestPreview } from '@/data/repositories/types';
import type { Room } from '@/domain/models/room';
import type { RoomTreeNode } from '@/domain/tree/roomTree';
import { useRoomsStore } from '@/features/rooms/store';
import { MoveRoomModal } from './MoveRoomModal';
import { RoomEditorModal } from './RoomEditorModal';

type RoomFilterChip = 'all' | 'pinned' | 'subrooms' | 'archived';

function formatRowTime(epochMs?: number): string {
  if (!epochMs) return '';
  const d = new Date(epochMs);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

interface FlatRoomRowProps {
  node: RoomTreeNode;
  isActive: boolean;
  isExpanded: boolean;
  entryCount: number;
  latest?: RoomLatestPreview;
  parentPathLabel?: string;
  flat?: boolean;
  onSelect: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onOpenActions: (room: Room) => void;
}

function FlatRoomRow({
  node,
  isActive,
  isExpanded,
  entryCount,
  latest,
  parentPathLabel,
  flat = false,
  onSelect,
  onToggleExpand,
  onOpenActions,
}: FlatRoomRowProps) {
  const { room, children } = node;
  const hasChildren = children.length > 0;

  const startRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const cancelledRef = useRef(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressedRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => () => clearLongPress(), []);

  const isNestedButton = (e: PointerEvent<HTMLElement>) => {
    if (!(e.target instanceof Element)) return false;
    const btn = e.target.closest('button');
    return btn !== null && btn !== e.currentTarget;
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (isNestedButton(e)) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    cancelledRef.current = false;
    longPressedRef.current = false;
    clearLongPress();
    longPressTimerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      onOpenActions(room);
    }, 480);
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!startRef.current || startRef.current.pointerId !== e.pointerId || cancelledRef.current) {
      return;
    }
    if (Math.hypot(e.clientX - startRef.current.x, e.clientY - startRef.current.y) > 8) {
      cancelledRef.current = true;
      clearLongPress();
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    clearLongPress();
    if (!startRef.current || startRef.current.pointerId !== e.pointerId) return;
    const wasCancelled = cancelledRef.current || longPressedRef.current;
    startRef.current = null;
    cancelledRef.current = false;
    if (!wasCancelled) {
      onSelect(room.id);
    }
  };

  const onPointerCancel = () => {
    clearLongPress();
    startRef.current = null;
    cancelledRef.current = false;
  };

  const previewText = latest
    ? latest.type === 'media'
      ? `📎 ${latest.content}`
      : latest.type === 'code'
        ? `</> ${latest.content}`
        : latest.content
    : parentPathLabel || room.description || '';

  return (
    <div
      role="button"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenActions(room);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(room.id);
        }
      }}
      className="vault-interactive flex min-h-[72px] w-full cursor-pointer items-center gap-3 pl-4 transition-colors active:bg-white/5"
      style={{
        backgroundColor: isActive ? 'rgba(255, 255, 255, 0.06)' : 'transparent',
        paddingLeft: flat ? '16px' : `${16 + (room.depth - 1) * 14}px`,
      }}
    >
      {/* Left: 48px circular avatar */}
      <div
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl"
        style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
      >
        {room.icon}
      </div>

      {/* Center + Right with hairline bottom divider aligned to text start */}
      <div
        className="flex min-w-0 flex-1 items-center justify-between gap-2 border-b py-3 pr-4"
        style={{ borderColor: 'var(--vault-border)' }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {hasChildren && (
              <button
                type="button"
                aria-label={isExpanded ? `Collapse ${room.name}` : `Expand ${room.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpand(room.id);
                }}
                className="vault-interactive -ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded hover:bg-white/10"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
            )}
            <span
              className="truncate text-[17px] font-semibold leading-snug"
              style={{ color: 'var(--vault-text-primary)' }}
            >
              {room.name}
            </span>
          </div>
          <p
            className="mt-0.5 truncate text-[14px] leading-snug"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            {previewText || '\u00A0'}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end justify-center gap-1.5">
          <span className="text-[13px]" style={{ color: 'var(--vault-text-muted)' }}>
            {formatRowTime(latest?.createdAt)}
          </span>
          <div className="flex items-center gap-1.5">
            {room.isPinned && (
              <Pin className="h-3.5 w-3.5" style={{ color: 'var(--vault-text-muted)' }} />
            )}
            {entryCount > 0 && (
              <span
                className="flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--vault-accent)',
                  color: '#000000',
                }}
              >
                {entryCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RoomSidebar({
  onOpenThemeCustomizer,
  onOpenSettings,
  onRoomSelected,
  className = '',
}: {
  onOpenThemeCustomizer: () => void;
  onOpenSettings: () => void;
  onRoomSelected?: () => void;
  className?: string;
}) {
  const rooms = useRoomsStore((s) => s.rooms);
  const roomsById = useRoomsStore((s) => s.roomsById);
  const tree = useRoomsStore((s) => s.tree);
  const entryCounts = useRoomsStore((s) => s.entryCounts);
  const latestEntries = useRoomsStore((s) => s.latestEntries);
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const expandedIds = useRoomsStore((s) => s.expandedIds);
  const isLoading = useRoomsStore((s) => s.isLoading);
  const roomsError = useRoomsStore((s) => s.error);
  const loadRooms = useRoomsStore((s) => s.loadRooms);
  const selectRoom = useRoomsStore((s) => s.selectRoom);
  const toggleExpand = useRoomsStore((s) => s.toggleExpand);
  const updateRoom = useRoomsStore((s) => s.updateRoom);
  const deleteRoom = useRoomsStore((s) => s.deleteRoom);

  const [filterChip, setFilterChip] = useState<RoomFilterChip>('all');
  const [roomSearch, setRoomSearch] = useState('');
  const [showTopMenu, setShowTopMenu] = useState(false);
  const topMenuRef = useRef<HTMLDivElement>(null);
  const [actionRoom, setActionRoom] = useState<Room | null>(null);
  const [isActionClosing, setIsActionClosing] = useState(false);
  const actionCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [editorState, setEditorState] = useState<
    | { mode: 'create'; parentRoom: Room | null }
    | { mode: 'edit'; room: Room }
    | null
  >(null);
  const [movingRoom, setMovingRoom] = useState<Room | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null);

  const handleSelectRoom = (id: string) => {
    selectRoom(id);
    onRoomSelected?.();
  };

  useEffect(() => () => {
    if (actionCloseTimerRef.current) clearTimeout(actionCloseTimerRef.current);
  }, []);

  useEffect(() => {
    if (!showTopMenu) return;
    const handlePointerDown = (event: globalThis.PointerEvent) => {
      if (topMenuRef.current && !topMenuRef.current.contains(event.target as Node)) {
        setShowTopMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowTopMenu(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showTopMenu]);

  useEffect(() => {
    if (!actionRoom) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeActionSheet();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionRoom]);

  const closeActionSheet = (afterClose?: () => void) => {
    if (isActionClosing) return;
    setIsActionClosing(true);
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180;
    actionCloseTimerRef.current = setTimeout(() => {
      setActionRoom(null);
      setIsActionClosing(false);
      actionCloseTimerRef.current = null;
      afterClose?.();
    }, delay);
  };

  const trimmedSearch = roomSearch.trim().toLowerCase();

  // Compute flat list when searching or when a non-'all' chip is active
  const flatFilteredRooms: Room[] | null = (() => {
    if (trimmedSearch) {
      return rooms.filter(
        (r) =>
          !r.isArchived &&
          (r.name.toLowerCase().includes(trimmedSearch) ||
            r.description.toLowerCase().includes(trimmedSearch)),
      );
    }
    if (filterChip === 'pinned') {
      return rooms.filter((r) => !r.isArchived && r.isPinned);
    }
    if (filterChip === 'subrooms') {
      return rooms.filter((r) => !r.isArchived && r.depth > 1);
    }
    if (filterChip === 'archived') {
      return rooms.filter((r) => r.isArchived);
    }
    return null;
  })();

  const renderTreeNodes = (nodes: RoomTreeNode[]) =>
    nodes.map((node) => {
      const { room, children } = node;
      const isExpanded = expandedIds.has(room.id);
      return (
        <div key={room.id}>
          <FlatRoomRow
            node={{ ...node, children }}
            isActive={room.id === activeRoomId}
            isExpanded={isExpanded}
            entryCount={entryCounts[room.id] ?? 0}
            latest={latestEntries[room.id]}
            onSelect={handleSelectRoom}
            onToggleExpand={toggleExpand}
            onOpenActions={setActionRoom}
          />
          {children.length > 0 && isExpanded && renderTreeNodes(children)}
        </div>
      );
    });

  const chips: Array<{ id: RoomFilterChip; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'pinned', label: 'Pinned' },
    { id: 'subrooms', label: 'Sub-rooms' },
    { id: 'archived', label: 'Archived' },
  ];

  return (
    <>
      <aside
        className={`vault-chrome flex h-full w-full shrink-0 flex-col border-r md:w-84 ${className}`}
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
        }}
      >
        {/* Top Action Bar */}
        <header
          className="vault-safe-top flex items-center justify-between px-4 pt-2 pb-1"
          style={{ backgroundColor: 'var(--vault-bg)' }}
        >
          <div ref={topMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowTopMenu((v) => !v)}
              aria-label="More options"
              aria-expanded={showTopMenu}
              aria-haspopup="menu"
              className="vault-interactive flex h-11 w-11 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--vault-surface-elevated)',
                color: 'var(--vault-text-primary)',
              }}
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>

            {showTopMenu && (
              <div
                role="menu"
                aria-label="Vault options"
                className="vault-modal-panel absolute top-12 left-0 z-30 w-52 overflow-hidden rounded-2xl border"
                style={{
                  backgroundColor: 'var(--vault-surface-elevated)',
                  borderColor: 'var(--vault-border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowTopMenu(false);
                    onOpenThemeCustomizer();
                  }}
                  className="vault-interactive flex min-h-[44px] w-full items-center gap-3 border-b px-4 text-left text-sm hover:bg-white/5"
                  style={{ borderColor: 'var(--vault-border)' }}
                >
                  <Palette className="h-4 w-4" style={{ color: 'var(--vault-accent)' }} />
                  <span>App Theme</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowTopMenu(false);
                    onOpenSettings();
                  }}
                  className="vault-interactive flex min-h-[44px] w-full items-center gap-3 px-4 text-left text-sm hover:bg-white/5"
                >
                  <Settings className="h-4 w-4" style={{ color: 'var(--vault-text-muted)' }} />
                  <span>Settings &amp; Backups</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setEditorState({ mode: 'create', parentRoom: null })}
            aria-label="New chat room"
            className="vault-interactive flex h-11 w-11 items-center justify-center rounded-full text-black"
            style={{ backgroundColor: 'var(--vault-accent)' }}
          >
            <Plus className="h-5 w-5 stroke-[2.5]" />
          </button>
        </header>

        {/* Large iOS Title */}
        <div className="px-4 pt-1 pb-2.5">
          <h1
            className="text-[34px] font-bold leading-tight tracking-tight"
            style={{ color: 'var(--vault-text-primary)' }}
          >
            Chats
          </h1>
        </div>

        {/* Full-Width Rounded Pill Search Bar */}
        <div className="px-4 pb-2.5">
          <div
            className="flex h-10 items-center gap-2 rounded-[12px] px-3"
            style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--vault-text-muted)' }} />
            <input
              type="search"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Search chats"
              aria-label="Search chat rooms"
              className="vault-selectable-text min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[var(--vault-text-muted)]"
              style={{ color: 'var(--vault-text-primary)' }}
            />
          </div>
        </div>

        {/* Quick Filter Chips */}
        <div className="vault-no-scrollbar flex items-center gap-2 overflow-x-auto px-4 pb-3">
          {chips.map((chip) => {
            const active = filterChip === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterChip(chip.id)}
                className="vault-interactive min-h-11 shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors active:scale-[0.98]"
                style={{
                  backgroundColor: active ? '#0F3D2E' : 'var(--vault-surface-elevated)',
                  color: active ? 'var(--vault-accent)' : 'var(--vault-text-muted)',
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Inline error notice */}
        {roomsError && (
          <div
            role="alert"
            className="mx-4 mb-2.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--vault-danger-soft)',
              borderColor: 'var(--vault-danger)',
              color: 'var(--vault-text-primary)',
            }}
          >
            <span className="min-w-0 flex-1 truncate">{roomsError}</span>
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="vault-interactive shrink-0 rounded-md px-2 py-1 font-semibold underline"
              style={{ color: 'var(--vault-danger)' }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Flat Full-Width Chat List */}
        <nav className="vault-scroll-pane vault-no-scrollbar flex-1 overflow-y-auto" aria-label="Rooms">
          {isLoading && rooms.length === 0 ? (
            <div role="status" aria-label="Loading rooms" className="space-y-1 px-4 py-2">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="flex min-h-[72px] animate-pulse items-center gap-3">
                  <div
                    className="h-12 w-12 shrink-0 rounded-full"
                    style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
                  />
                  <div className="flex-1 space-y-2">
                    <div
                      className="h-4 w-32 rounded-md"
                      style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
                    />
                    <div
                      className="h-3 w-48 rounded-md opacity-70"
                      style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : flatFilteredRooms ? (
            flatFilteredRooms.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <p className="text-sm font-medium" style={{ color: 'var(--vault-text-primary)' }}>
                  No chats found
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--vault-text-muted)' }}>
                  {trimmedSearch
                    ? `No rooms match "${roomSearch.trim()}".`
                    : `You have no ${filterChip} rooms yet.`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setRoomSearch('');
                    setFilterChip('all');
                  }}
                  className="vault-interactive mt-3 min-h-11 rounded-xl border px-4 text-xs font-medium hover:bg-white/5"
                  style={{
                    borderColor: 'var(--vault-border)',
                    color: 'var(--vault-accent)',
                  }}
                >
                  {trimmedSearch ? 'Clear search' : 'Show all chats'}
                </button>
              </div>
            ) : (
              flatFilteredRooms.map((r) => {
                const parent = r.parentId ? roomsById.get(r.parentId) : undefined;
                return (
                  <FlatRoomRow
                    key={r.id}
                    node={{ room: r, children: [], descendantRoomCount: 0 }}
                    isActive={r.id === activeRoomId}
                    isExpanded={false}
                    entryCount={entryCounts[r.id] ?? 0}
                    latest={latestEntries[r.id]}
                    parentPathLabel={parent ? `${parent.name} › ${r.name}` : undefined}
                    flat
                    onSelect={handleSelectRoom}
                    onToggleExpand={toggleExpand}
                    onOpenActions={setActionRoom}
                  />
                );
              })
            )
          ) : tree.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <p className="text-sm font-semibold" style={{ color: 'var(--vault-text-primary)' }}>
                No active rooms yet
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--vault-text-muted)' }}>
                Create a chat room to start organizing notes, links, and files.
              </p>
              <button
                type="button"
                onClick={() => setEditorState({ mode: 'create', parentRoom: null })}
                className="vault-interactive mt-4 flex min-h-11 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--vault-accent)' }}
              >
                <Plus className="h-4 w-4" />
                <span>Create First Room</span>
              </button>
            </div>
          ) : (
            renderTreeNodes(tree)
          )}
        </nav>
      </aside>

      {/* iOS-Style Room Action Sheet (Long-press / Right-click) */}
      {actionRoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Actions for ${actionRoom.name}`}
          className={`vault-modal-backdrop vault-chrome fixed inset-0 z-50 flex items-end justify-center p-3 md:items-center ${
            isActionClosing ? 'vault-modal-backdrop-exit' : ''
          }`}
          onClick={() => closeActionSheet()}
        >
          <div
            className={`vault-modal-panel w-full max-w-sm overflow-hidden rounded-2xl border ${
              isActionClosing ? 'vault-modal-panel-exit' : ''
            }`}
            style={{
              backgroundColor: 'var(--vault-sidebar-bg)',
              borderColor: 'var(--vault-border)',
              color: 'var(--vault-text-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-2"
              style={{ borderColor: 'var(--vault-border)' }}
            >
              <span className="truncate text-sm font-semibold">
                {actionRoom.icon} {actionRoom.name}
              </span>
              <button
                type="button"
                onClick={() => closeActionSheet()}
                aria-label="Close actions"
                className="vault-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--vault-border)' }}>
              {actionRoom.depth < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    const target = actionRoom;
                    closeActionSheet(() => setEditorState({ mode: 'create', parentRoom: target }));
                  }}
                  className="vault-interactive flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-sm hover:bg-white/5"
                >
                  <FolderPlus className="h-4 w-4" style={{ color: 'var(--vault-accent)' }} />
                  <span>New Sub-room</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = actionRoom;
                  closeActionSheet(() => setEditorState({ mode: 'edit', room: target }));
                }}
                className="vault-interactive flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-sm hover:bg-white/5"
              >
                <Pencil className="h-4 w-4" />
                <span>Edit Name &amp; Icon</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = actionRoom;
                  closeActionSheet(() => void updateRoom(target.id, { isPinned: !target.isPinned }));
                }}
                className="vault-interactive flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-sm hover:bg-white/5"
              >
                <Pin className="h-4 w-4" />
                <span>{actionRoom.isPinned ? 'Unpin Chat' : 'Pin Chat'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = actionRoom;
                  closeActionSheet(() => setMovingRoom(target));
                }}
                className="vault-interactive flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-sm hover:bg-white/5"
              >
                <FolderInput className="h-4 w-4" />
                <span>Move Chat</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = actionRoom;
                  closeActionSheet(() => void updateRoom(target.id, { isArchived: !target.isArchived }));
                }}
                className="vault-interactive flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-sm hover:bg-white/5"
              >
                <Archive className="h-4 w-4" />
                <span>{actionRoom.isArchived ? 'Unarchive Chat' : 'Archive Chat'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = actionRoom;
                  closeActionSheet(() => setDeletingRoom(target));
                }}
                className="vault-interactive flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-sm text-red-400 hover:bg-white/5"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete Chat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {editorState && (
        <RoomEditorModal
          mode={editorState.mode}
          room={editorState.mode === 'edit' ? editorState.room : undefined}
          parentRoom={editorState.mode === 'create' ? editorState.parentRoom : undefined}
          onClose={() => setEditorState(null)}
          onCreated={onRoomSelected}
        />
      )}

      {movingRoom && <MoveRoomModal room={movingRoom} onClose={() => setMovingRoom(null)} />}

      {deletingRoom && (
        <ConfirmDialog
          title="Delete Room"
          message={`Delete "${deletingRoom.icon} ${deletingRoom.name}" and all sub-rooms and messages inside it?`}
          onCancel={() => setDeletingRoom(null)}
          onConfirm={() => {
            const targetId = deletingRoom.id;
            setDeletingRoom(null);
            void deleteRoom(targetId);
          }}
        />
      )}
    </>
  );
}
