import {
  Archive,
  ChevronDown,
  ChevronRight,
  FolderInput,
  Palette,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Room } from '@/domain/models/room';
import type { RoomTreeNode } from '@/domain/tree/roomTree';
import { useRoomsStore } from '@/features/rooms/store';
import { useSafeTap } from '@/utils/useSafeTap';
import { MoveRoomModal } from './MoveRoomModal';
import { RoomEditorModal } from './RoomEditorModal';

interface RoomRowProps {
  node: RoomTreeNode;
  activeRoomId: string | null;
  expandedIds: Set<string>;
  entryCounts: Record<string, number>;
  onSelect: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onStartSubRoom: (parentRoom: Room) => void;
  onEditRoom: (room: Room) => void;
  onTogglePin: (room: Room) => void;
  onToggleArchive: (room: Room) => void;
  onMove: (room: Room) => void;
  onDelete: (id: string) => void;
}

function RoomRow({
  node,
  activeRoomId,
  expandedIds,
  entryCounts,
  onSelect,
  onToggleExpand,
  onStartSubRoom,
  onEditRoom,
  onTogglePin,
  onToggleArchive,
  onMove,
  onDelete,
}: RoomRowProps) {
  const { room, children, descendantRoomCount } = node;
  const isActive = room.id === activeRoomId;
  const hasChildren = children.length > 0;
  const isExpanded = expandedIds.has(room.id);
  const count = entryCounts[room.id] ?? 0;

  const safeTap = useSafeTap({ onTap: () => onSelect(room.id) });

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        {...safeTap}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(room.id);
          }
        }}
        className="vault-interactive group flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg py-1.5 pr-2 transition-colors"
        style={{
          backgroundColor: isActive ? 'var(--vault-surface-elevated)' : 'transparent',
          paddingLeft: `${8 + (room.depth - 1) * 12}px`,
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {hasChildren ? (
            <button
              type="button"
              aria-label={isExpanded ? `Collapse ${room.name}` : `Expand ${room.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand(room.id);
              }}
              className="vault-interactive flex h-7 w-6 shrink-0 items-center justify-center rounded hover:bg-white/10"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}

          <span className="shrink-0 text-base leading-none">{room.icon}</span>
          <span className="truncate text-sm font-medium">{room.name}</span>

          {room.isPinned && (
            <Pin className="h-3 w-3 shrink-0" style={{ color: 'var(--vault-accent)' }} />
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {(count > 0 || descendantRoomCount > 0) && (
            <span
              className="rounded-full px-1.5 py-0.5 text-[10px] font-medium md:group-hover:hidden"
              style={{
                backgroundColor: 'var(--vault-surface-elevated)',
                color: 'var(--vault-text-muted)',
              }}
              title={`${count} entries${descendantRoomCount > 0 ? `, ${descendantRoomCount} sub-rooms` : ''}`}
            >
              {count}
              {descendantRoomCount > 0 ? `+${descendantRoomCount}` : ''}
            </span>
          )}

          <div
            className="flex items-center gap-0.5 md:hidden md:group-hover:flex md:group-focus-within:flex"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            {room.depth < 3 && (
              <button
                type="button"
                title="Add sub-room"
                aria-label={`Add sub-room inside ${room.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onStartSubRoom(room);
                }}
                className="vault-interactive rounded p-1.5 hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Edit room name & icon"
              aria-label={`Edit ${room.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onEditRoom(room);
              }}
              className="vault-interactive rounded p-1.5 hover:bg-white/10"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={room.isPinned ? 'Unpin room' : 'Pin room'}
              aria-label={room.isPinned ? `Unpin ${room.name}` : `Pin ${room.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(room);
              }}
              className="vault-interactive hidden rounded p-1.5 hover:bg-white/10 sm:inline-flex"
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Move room"
              aria-label={`Move ${room.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onMove(room);
              }}
              className="vault-interactive hidden rounded p-1.5 hover:bg-white/10 sm:inline-flex"
            >
              <FolderInput className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Archive room"
              aria-label={`Archive ${room.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleArchive(room);
              }}
              className="vault-interactive hidden rounded p-1.5 hover:bg-white/10 sm:inline-flex"
            >
              <Archive className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Delete room"
              aria-label={`Delete ${room.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(room.id);
              }}
              className="vault-interactive hidden rounded p-1.5 hover:bg-white/10 hover:text-red-400 sm:inline-flex"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div className="space-y-0.5">
          {children.map((child) => (
            <RoomRow
              key={child.room.id}
              node={child}
              activeRoomId={activeRoomId}
              expandedIds={expandedIds}
              entryCounts={entryCounts}
              onSelect={onSelect}
              onToggleExpand={onToggleExpand}
              onStartSubRoom={onStartSubRoom}
              onEditRoom={onEditRoom}
              onTogglePin={onTogglePin}
              onToggleArchive={onToggleArchive}
              onMove={onMove}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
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
  const tree = useRoomsStore((s) => s.tree);
  const entryCounts = useRoomsStore((s) => s.entryCounts);
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const expandedIds = useRoomsStore((s) => s.expandedIds);
  const selectRoom = useRoomsStore((s) => s.selectRoom);
  const toggleExpand = useRoomsStore((s) => s.toggleExpand);
  const updateRoom = useRoomsStore((s) => s.updateRoom);
  const deleteRoom = useRoomsStore((s) => s.deleteRoom);

  const [editorState, setEditorState] = useState<
    | { mode: 'create'; parentRoom: Room | null }
    | { mode: 'edit'; room: Room }
    | null
  >(null);
  const [movingRoom, setMovingRoom] = useState<Room | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [roomSearch, setRoomSearch] = useState('');

  const archivedRooms = rooms.filter((r) => r.isArchived);
  const trimmedSearch = roomSearch.trim().toLowerCase();
  const filteredRooms = trimmedSearch
    ? rooms.filter(
        (r) =>
          !r.isArchived &&
          (r.name.toLowerCase().includes(trimmedSearch) ||
            r.description.toLowerCase().includes(trimmedSearch)),
      )
    : null;

  const handleSelectRoom = (id: string) => {
    selectRoom(id);
    onRoomSelected?.();
  };

  return (
    <>
      <aside
        className={`vault-chrome flex h-full w-full shrink-0 flex-col border-r md:w-76 ${className}`}
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
        }}
      >
        <header
          className="vault-safe-top flex min-h-14 items-center justify-between border-b px-4"
          style={{ borderColor: 'var(--vault-border)' }}
        >
          <div className="flex items-center gap-2">
            <span className="text-lg">🔐</span>
            <h1 className="text-sm font-semibold tracking-tight">Chat</h1>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenThemeCustomizer}
              aria-label="App theme"
              title="App theme"
              className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:opacity-80"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              <Palette className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Vault settings"
              title="Vault settings & backups"
              className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:opacity-80"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setEditorState({ mode: 'create', parentRoom: null })}
              aria-label="New top-level room"
              title="New top-level room"
              className="vault-interactive flex h-10 w-10 items-center justify-center rounded-lg hover:opacity-80"
              style={{ color: 'var(--vault-accent)' }}
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="border-b px-3 py-2" style={{ borderColor: 'var(--vault-border)' }}>
          <div
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
          >
            <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--vault-text-muted)' }} />
            <input
              type="search"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Search rooms..."
              aria-label="Search chat rooms"
              className="vault-selectable-text min-w-0 flex-1 bg-transparent text-xs outline-none"
              style={{ color: 'var(--vault-text-primary)' }}
            />
          </div>
        </div>

        <nav className="vault-scroll-pane flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Rooms">
          {filteredRooms ? (
            filteredRooms.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs" style={{ color: 'var(--vault-text-muted)' }}>
                No matching rooms
              </p>
            ) : (
              filteredRooms.map((r) => (
                <RoomRow
                  key={r.id}
                  node={{ room: r, children: [], descendantRoomCount: 0 }}
                  activeRoomId={activeRoomId}
                  expandedIds={expandedIds}
                  entryCounts={entryCounts}
                  onSelect={handleSelectRoom}
                  onToggleExpand={toggleExpand}
                  onStartSubRoom={(parentRoom) => setEditorState({ mode: 'create', parentRoom })}
                  onEditRoom={(room) => setEditorState({ mode: 'edit', room })}
                  onTogglePin={(room) => void updateRoom(room.id, { isPinned: !room.isPinned })}
                  onToggleArchive={(room) =>
                    void updateRoom(room.id, { isArchived: !room.isArchived })
                  }
                  onMove={(room) => setMovingRoom(room)}
                  onDelete={(id) => {
                    const target = rooms.find((room) => room.id === id);
                    if (target) setDeletingRoom(target);
                  }}
                />
              ))
            )
          ) : (
            tree.map((node) => (
              <RoomRow
                key={node.room.id}
                node={node}
                activeRoomId={activeRoomId}
                expandedIds={expandedIds}
                entryCounts={entryCounts}
                onSelect={handleSelectRoom}
                onToggleExpand={toggleExpand}
                onStartSubRoom={(parentRoom) => setEditorState({ mode: 'create', parentRoom })}
                onEditRoom={(room) => setEditorState({ mode: 'edit', room })}
                onTogglePin={(r) => void updateRoom(r.id, { isPinned: !r.isPinned })}
                onToggleArchive={(r) => void updateRoom(r.id, { isArchived: !r.isArchived })}
                onMove={(r) => setMovingRoom(r)}
                onDelete={(id) => {
                  const target = rooms.find((r) => r.id === id);
                  if (target) setDeletingRoom(target);
                }}
              />
            ))
          )}

          {archivedRooms.length > 0 && (
            <div className="pt-3">
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="vault-interactive flex w-full items-center gap-1.5 px-2 py-1.5 text-xs font-medium"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                {showArchived ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                <span>Archived ({archivedRooms.length})</span>
              </button>
              {showArchived && (
                <div className="mt-1 space-y-1">
                  {archivedRooms.map((r) => (
                    <div
                      key={r.id}
                      className="flex min-h-[40px] items-center justify-between rounded-lg px-3 py-1 text-sm opacity-75"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectRoom(r.id)}
                        className="vault-interactive flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span>{r.icon}</span>
                        <span className="truncate">{r.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateRoom(r.id, { isArchived: false })}
                        className="vault-interactive text-xs hover:underline"
                        style={{ color: 'var(--vault-accent)' }}
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>
      </aside>

      {editorState && (
        <RoomEditorModal
          mode={editorState.mode}
          room={editorState.mode === 'edit' ? editorState.room : undefined}
          parentRoom={editorState.mode === 'create' ? editorState.parentRoom : undefined}
          onClose={() => setEditorState(null)}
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
