import { ChevronRight, FolderPlus, Layers, Palette, Pencil } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { getRoomBreadcrumbs } from '@/domain/tree/roomTree';
import { LoginScreen } from '@/features/auth/components/LoginScreen';
import { useAuthStore } from '@/features/auth/store';
import { ComposerBar } from '@/features/composer/components/ComposerBar';
import { RoomEditorModal } from '@/features/rooms/components/RoomEditorModal';
import { RoomSidebar } from '@/features/rooms/components/RoomSidebar';
import { useRoomsStore } from '@/features/rooms/store';
import { MessageStream } from '@/features/stream/components/MessageStream';
import { useStreamStore } from '@/features/stream/store';
import { ThemeWallpaperModal } from '@/features/theme/components/ThemeWallpaperModal';
import { useThemeStore } from '@/features/theme/store';

export function App() {
  const user = useAuthStore((s) => s.user);
  const isLocked = useAuthStore((s) => s.isLocked);
  const loadAuth = useAuthStore((s) => s.loadAuth);

  const loadRooms = useRoomsStore((s) => s.loadRooms);
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const rooms = useRoomsStore((s) => s.rooms);
  const roomsById = useRoomsStore((s) => s.roomsById);
  const selectRoom = useRoomsStore((s) => s.selectRoom);
  const includeDescendants = useRoomsStore((s) => s.includeDescendants);
  const setIncludeDescendants = useRoomsStore((s) => s.setIncludeDescendants);

  const loadStream = useStreamStore((s) => s.loadStream);
  const loadTheme = useThemeStore((s) => s.loadTheme);

  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [headerRoomModal, setHeaderRoomModal] = useState<'edit' | 'subroom' | null>(null);

  useEffect(() => {
    loadAuth();
    void loadTheme();
    void loadRooms();
  }, [loadAuth, loadTheme, loadRooms]);

  const activeRoom = activeRoomId ? roomsById.get(activeRoomId) : undefined;

  const breadcrumbs = useMemo(() => {
    if (!activeRoomId) return [];
    return getRoomBreadcrumbs(activeRoomId, roomsById);
  }, [activeRoomId, roomsById]);

  const hasSubRooms = useMemo(() => {
    if (!activeRoomId) return false;
    return rooms.some((r) => r.parentId === activeRoomId);
  }, [activeRoomId, rooms]);

  useEffect(() => {
    if (!activeRoomId) {
      void loadStream([]);
      return;
    }
    if (includeDescendants && activeRoom) {
      const prefix = `${activeRoom.path}/`;
      const targetIds = rooms
        .filter((r) => r.id === activeRoom.id || r.path.startsWith(prefix))
        .map((r) => r.id);
      void loadStream(targetIds);
    } else {
      void loadStream([activeRoomId]);
    }
  }, [activeRoomId, activeRoom, includeDescendants, rooms, loadStream]);

  if (!user || isLocked) {
    return (
      <ErrorBoundary fallbackTitle="Authentication error">
        <LoginScreen />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary fallbackTitle="Vault encountered an unexpected error">
      <div className="vault-safe-x flex h-dvh w-screen overflow-hidden">
        <RoomSidebar onOpenThemeModal={() => setIsThemeModalOpen(true)} />

        <main className="flex min-w-0 flex-1 flex-col">
          <header
            className="vault-chrome vault-safe-top flex min-h-14 items-center justify-between gap-2 border-b px-4"
            style={{
              backgroundColor: 'var(--vault-sidebar-bg)',
              borderColor: 'var(--vault-border)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="text-lg">{activeRoom?.icon ?? '💬'}</span>
              <div className="min-w-0">
                {breadcrumbs.length > 1 && (
                  <div
                    className="flex items-center gap-1 text-[11px]"
                    style={{ color: 'var(--vault-text-muted)' }}
                  >
                    {breadcrumbs.slice(0, -1).map((crumb) => (
                      <span key={crumb.id} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => selectRoom(crumb.id)}
                          className="hover:underline"
                        >
                          {crumb.icon} {crumb.name}
                        </button>
                        <ChevronRight className="h-3 w-3" />
                      </span>
                    ))}
                  </div>
                )}
                <h2 className="truncate text-sm font-semibold">
                  {activeRoom?.name ?? 'Select a room'}
                </h2>
                {activeRoom?.description && (
                  <p className="truncate text-xs" style={{ color: 'var(--vault-text-muted)' }}>
                    {activeRoom.description}
                  </p>
                )}
              </div>
            </div>

            {activeRoom && (
              <div className="flex shrink-0 items-center gap-1">
                {hasSubRooms && (
                  <button
                    type="button"
                    onClick={() => setIncludeDescendants(!includeDescendants)}
                    title="Include sub-room messages"
                    aria-label="Include sub-room messages"
                    className="vault-interactive flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium"
                    style={{
                      backgroundColor: includeDescendants
                        ? 'var(--vault-accent)'
                        : 'var(--vault-surface-elevated)',
                      color: includeDescendants ? '#fff' : 'var(--vault-text-muted)',
                    }}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Sub-rooms</span>
                  </button>
                )}
                {activeRoom.depth < 3 && (
                  <button
                    type="button"
                    onClick={() => setHeaderRoomModal('subroom')}
                    title="Create sub-room inside this room"
                    aria-label="Create sub-room"
                    className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
                    style={{ color: 'var(--vault-text-muted)' }}
                  >
                    <FolderPlus className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHeaderRoomModal('edit')}
                  title="Edit room icon & name"
                  aria-label="Edit room"
                  className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
                  style={{ color: 'var(--vault-text-muted)' }}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsThemeModalOpen(true)}
                  title="Edit background & wallpaper"
                  aria-label="Edit background"
                  className="vault-interactive flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
                  style={{ color: 'var(--vault-text-muted)' }}
                >
                  <Palette className="h-4 w-4" />
                </button>
              </div>
            )}
          </header>

          <ErrorBoundary fallbackTitle="Message stream error">
            <MessageStream
              roomName={activeRoom?.name ?? 'Vault'}
              roomWallpaperColor={activeRoom?.wallpaperColor}
              roomWallpaperImage={activeRoom?.wallpaperImage}
            />
          </ErrorBoundary>

          <ComposerBar roomId={activeRoomId} />
        </main>
      </div>

      {isThemeModalOpen && <ThemeWallpaperModal onClose={() => setIsThemeModalOpen(false)} />}

      {headerRoomModal === 'edit' && activeRoom && (
        <RoomEditorModal
          mode="edit"
          room={activeRoom}
          onClose={() => setHeaderRoomModal(null)}
        />
      )}

      {headerRoomModal === 'subroom' && activeRoom && (
        <RoomEditorModal
          mode="create"
          parentRoom={activeRoom}
          onClose={() => setHeaderRoomModal(null)}
        />
      )}
    </ErrorBoundary>
  );
}
