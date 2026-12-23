import { ArrowLeft, ChevronRight, FolderPlus, Palette, Pencil, Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Room } from '@/domain/models/room';
import { getRoomBreadcrumbs } from '@/domain/tree/roomTree';
import { useRoomsStore } from '@/features/rooms/store';

export function RoomBreadcrumbs({
  onBackMobile,
  onOpenSearch,
  onEditActiveRoom,
  onCreateSubRoom,
  onOpenWallpaper,
}: {
  onBackMobile: () => void;
  onOpenSearch: () => void;
  onEditActiveRoom: (room: Room) => void;
  onCreateSubRoom: (parentRoom: Room) => void;
  onOpenWallpaper: () => void;
}) {
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const roomsById = useRoomsStore((s) => s.roomsById);
  const selectRoom = useRoomsStore((s) => s.selectRoom);

  const activeRoom = activeRoomId ? roomsById.get(activeRoomId) : undefined;
  const breadcrumbs = activeRoomId ? getRoomBreadcrumbs(activeRoomId, roomsById) : [];
  const trailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = trailRef.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth;
  }, [activeRoomId, breadcrumbs.length]);

  return (
    <header
      className="vault-chrome vault-safe-top flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-3 md:px-4"
      style={{
        backgroundColor: 'var(--vault-bg)',
        borderColor: 'var(--vault-border)',
      }}
    >
      <div ref={trailRef} className="vault-no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={onBackMobile}
          aria-label="Back to rooms"
          className="vault-interactive mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/10 md:hidden"
          style={{ color: 'var(--vault-text-primary)' }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        {breadcrumbs.length === 0 ? (
          <span className="text-sm font-semibold">Select a room</span>
        ) : (
          breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <div key={crumb.id} className="flex shrink-0 items-center gap-1">
                {index > 0 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: 'var(--vault-text-muted)' }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => selectRoom(crumb.id)}
                  className="vault-interactive flex min-h-11 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm transition-colors hover:bg-white/5"
                  style={{
                    fontWeight: isLast ? 600 : 400,
                    color: isLast ? 'var(--vault-text-primary)' : 'var(--vault-text-muted)',
                  }}
                >
                  <span>{crumb.icon}</span>
                  <span className="max-w-[140px] truncate">{crumb.name}</span>
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {activeRoom && (
          <>
            <button
              type="button"
              onClick={() => onEditActiveRoom(activeRoom)}
              aria-label="Edit room name and icon"
              title="Edit room name & icon"
              className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              <Pencil className="h-4 w-4" />
            </button>

            {activeRoom.depth < 3 && (
              <button
                type="button"
                onClick={() => onCreateSubRoom(activeRoom)}
                aria-label="Create sub-room"
                title="New sub-room"
                className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
                style={{ color: 'var(--vault-text-muted)' }}
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenWallpaper}
              aria-label="Room background and theme"
              title="Room background & theme"
              className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              <Palette className="h-4 w-4" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search saved notes"
          title="Find a saved note (Cmd/Ctrl+K)"
          className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          style={{ color: 'var(--vault-text-muted)' }}
        >
          <Search className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
