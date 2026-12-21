import {
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Lock,
  LogOut,
  Palette,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { Room } from '@/domain/models/room';
import type { RoomTreeNode } from '@/domain/tree/roomTree';
import { useAuthStore } from '@/features/auth/store';
import { RoomEditorModal } from '@/features/rooms/components/RoomEditorModal';
import { useRoomsStore } from '@/features/rooms/store';
import { useSafeTap } from '@/utils/useSafeTap';

type EditorState =
  | { mode: 'create'; parentRoom: Room | null }
  | { mode: 'edit'; room: Room }
  | null;

function RoomTreeBranch({
  node,
  activeRoomId,
  expandedIds,
  onToggleExpand,
  onSelect,
  onAddSubRoom,
  onEdit,
  onDelete,
}: {
  node: RoomTreeNode;
  activeRoomId: string | null;
  expandedIds: Set<string>;
  onToggleExpand: (id: string) => void;
  onSelect: (id: string) => void;
  onAddSubRoom: (parent: Room) => void;
  onEdit: (room: Room) => void;
  onDelete: (id: string) => void;
}) {
  const { room, children } = node;
  const isActive = room.id === activeRoomId;
  const hasChildren = children.length > 0;
  // Default-expand rooms unless explicitly collapsed? Here expandedIds tracks expanded nodes;
  // let's treat nodes with children as expanded when in expandedIds.
  const isExpanded = expandedIds.has(room.id);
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
        className="vault-interactive group flex min-h-[42px] cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 transition-colors"
        style={{
          backgroundColor: isActive ? 'var(--vault-surface-elevated)' : 'transparent',
          paddingLeft: `${8 + (room.depth - 1) * 14}px`,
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
              className="vault-interactive flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-black/20"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}
          <span className="text-base leading-none">{room.icon}</span>
          <span className="truncate text-sm font-medium">{room.name}</span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          {room.depth < 3 && (
            <button
              type="button"
              title="Add sub-room"
              aria-label={`Add sub-room in ${room.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onAddSubRoom(room);
              }}
              className="vault-interactive flex h-7 w-7 items-center justify-center rounded hover:bg-black/20"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            title="Edit room"
            aria-label={`Edit ${room.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(room);
            }}
            className="vault-interactive flex h-7 w-7 items-center justify-center rounded hover:bg-black/20"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete room"
            aria-label={`Delete ${room.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(room.id);
            }}
            className="vault-interactive flex h-7 w-7 items-center justify-center rounded hover:bg-black/20"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div className="space-y-0.5">
          {children.map((child) => (
            <RoomTreeBranch
              key={child.room.id}
              node={child}
              activeRoomId={activeRoomId}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
              onAddSubRoom={onAddSubRoom}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function RoomSidebar({ onOpenThemeModal }: { onOpenThemeModal: () => void }) {
  const tree = useRoomsStore((s) => s.tree);
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const expandedIds = useRoomsStore((s) => s.expandedIds);
  const selectRoom = useRoomsStore((s) => s.selectRoom);
  const toggleExpand = useRoomsStore((s) => s.toggleExpand);
  const deleteRoom = useRoomsStore((s) => s.deleteRoom);

  const user = useAuthStore((s) => s.user);
  const lock = useAuthStore((s) => s.lock);
  const logout = useAuthStore((s) => s.logout);

  const [editorState, setEditorState] = useState<EditorState>(null);

  return (
    <aside
      className="vault-chrome flex h-full w-72 shrink-0 flex-col border-r"
      style={{
        backgroundColor: 'var(--vault-sidebar-bg)',
        borderColor: 'var(--vault-border)',
      }}
    >
      <header
        className="vault-safe-top flex min-h-14 items-center justify-between border-b px-3"
        style={{ borderColor: 'var(--vault-border)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-lg">{user?.avatar ?? '🔐'}</span>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight">
              {user?.username ?? 'Self-Chat Vault'}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onOpenThemeModal}
            title="Edit background & theme"
            aria-label="Edit background and theme"
            className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            <Palette className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditorState({ mode: 'create', parentRoom: null })}
            title="New room"
            aria-label="New room"
            className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
            style={{ color: 'var(--vault-accent)' }}
          >
            <Plus className="h-5 w-5" />
          </button>
          {user?.passcode && (
            <button
              type="button"
              onClick={lock}
              title="Lock vault"
              aria-label="Lock vault"
              className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              <Lock className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <nav className="vault-scroll-pane flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Rooms">
        {tree.map((node) => (
          <RoomTreeBranch
            key={node.room.id}
            node={node}
            activeRoomId={activeRoomId}
            expandedIds={expandedIds}
            onToggleExpand={toggleExpand}
            onSelect={selectRoom}
            onAddSubRoom={(parent) => setEditorState({ mode: 'create', parentRoom: parent })}
            onEdit={(room) => setEditorState({ mode: 'edit', room })}
            onDelete={deleteRoom}
          />
        ))}
      </nav>

      {editorState && (
        <RoomEditorModal
          mode={editorState.mode}
          room={editorState.mode === 'edit' ? editorState.room : undefined}
          parentRoom={editorState.mode === 'create' ? editorState.parentRoom : undefined}
          onClose={() => setEditorState(null)}
        />
      )}
    </aside>
  );
}
