import { useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import type { Room } from '@/domain/models/room';
import { StartScreen } from '@/features/auth/components/StartScreen';
import { useAuthStore } from '@/features/auth/store';
import { ComposerBar } from '@/features/composer/components/ComposerBar';
import { RoomBreadcrumbs } from '@/features/rooms/components/RoomBreadcrumbs';
import { RoomEditorModal } from '@/features/rooms/components/RoomEditorModal';
import { RoomSidebar } from '@/features/rooms/components/RoomSidebar';
import { useRoomsStore } from '@/features/rooms/store';
import { SearchDrawer } from '@/features/search/components/SearchDrawer';
import { useSearchStore } from '@/features/search/store';
import { VaultSettingsModal } from '@/features/settings/components/VaultSettingsModal';
import { MessageStream } from '@/features/stream/components/MessageStream';
import { StreamFilterBar } from '@/features/stream/components/StreamFilterBar';
import { useStreamStore } from '@/features/stream/store';
import { ThemeCustomizer } from '@/features/theme/components/ThemeCustomizer';
import { ThemeWallpaperModal } from '@/features/theme/components/ThemeWallpaperModal';
import { useThemeStore } from '@/features/theme/store';
import { useEdgeSwipeBack } from '@/utils/useEdgeSwipeBack';

export function App() {
  const authMode = useAuthStore((s) => s.mode);
  const loadAuth = useAuthStore((s) => s.loadAuth);

  const loadRooms = useRoomsStore((s) => s.loadRooms);
  const selectRoom = useRoomsStore((s) => s.selectRoom);
  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const includeDescendants = useRoomsStore((s) => s.includeDescendants);
  const setIncludeDescendants = useRoomsStore((s) => s.setIncludeDescendants);
  const rooms = useRoomsStore((s) => s.rooms);
  const roomsById = useRoomsStore((s) => s.roomsById);
  const getActiveQueryRoomIds = useRoomsStore((s) => s.getActiveQueryRoomIds);
  const refreshEntryCounts = useRoomsStore((s) => s.refreshEntryCounts);

  const loadStream = useStreamStore((s) => s.loadStream);
  const filter = useStreamStore((s) => s.filter);
  const setFilter = useStreamStore((s) => s.setFilter);
  const entriesLength = useStreamStore((s) => s.entries.length);

  const loadTheme = useThemeStore((s) => s.loadTheme);
  const hydrateSearch = useSearchStore((s) => s.hydrateIndex);
  const openSearch = useSearchStore((s) => s.openSearch);
  const closeSearch = useSearchStore((s) => s.closeSearch);

  const [mobileView, setMobileView] = useState<'rooms' | 'stream'>('rooms');
  const [isMobileLayout, setIsMobileLayout] = useState(() =>
    window.matchMedia('(max-width: 767px)').matches,
  );
  const [viewport, setViewport] = useState<{
    height: number;
    offsetTop: number;
    keyboardOpen: boolean;
  } | null>(null);
  const [isAppThemeOpen, setIsAppThemeOpen] = useState(false);
  const [isRoomWallpaperOpen, setIsRoomWallpaperOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);
  const [headerRoomEditor, setHeaderRoomEditor] = useState<
    { mode: 'create'; parentRoom: Room } | { mode: 'edit'; room: Room } | null
  >(null);
  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(null);
  const mobileStreamRef = useRef<HTMLElement>(null);
  const mobileSidebarRef = useRef<HTMLDivElement>(null);

  const handleMobileBack = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const activeRoom = activeRoomId ? roomsById.get(activeRoomId) : undefined;
    if (activeRoom?.parentId) {
      selectRoom(activeRoom.parentId);
      return;
    }
    setMobileView('rooms');
  };

  const handleMobileRoomSelected = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setMobileView('stream');
  };

  const edgeSwipeHandlers = useEdgeSwipeBack({
    enabled: mobileView === 'stream',
    targetRef: mobileStreamRef,
    backdropRef: mobileSidebarRef,
    onSwipeBack: handleMobileBack,
  });

  useEffect(() => {
    loadAuth();
    void loadTheme();
    void loadRooms();
    void hydrateSearch();
  }, [loadAuth, loadTheme, loadRooms, hydrateSearch]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const updateLayout = () => setIsMobileLayout(mediaQuery.matches);
    updateLayout();
    mediaQuery.addEventListener('change', updateLayout);
    return () => mediaQuery.removeEventListener('change', updateLayout);
  }, []);

  // Keep the app shell aligned with Safari's visible viewport while the keyboard animates.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let frame = 0;
    const updateViewport = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setViewport({
          height: vv.height,
          offsetTop: vv.offsetTop,
          keyboardOpen: vv.height < window.innerHeight - 100,
        });
      });
    };
    updateViewport();
    vv.addEventListener('resize', updateViewport);
    vv.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener('resize', updateViewport);
      vv.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, []);

  useEffect(() => {
    const resetDocumentScroll = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        !target.matches('input:not([type="color"]):not([type="checkbox"]):not([type="file"]), textarea, select')
      ) {
        return;
      }
      requestAnimationFrame(() => {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      });
    };
    document.addEventListener('focusin', resetDocumentScroll);
    return () => document.removeEventListener('focusin', resetDocumentScroll);
  }, []);

  // Global keyboard shortcuts (Cmd/Ctrl+K for search, Escape to close overlays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      } else if (e.key === 'Escape') {
        closeSearch();
        setIsAppThemeOpen(false);
        setIsRoomWallpaperOpen(false);
        setIsSettingsOpen(false);
        setHeaderRoomEditor(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openSearch, closeSearch]);

  const queryRoomIds = getActiveQueryRoomIds();

  useEffect(() => {
    void loadStream(queryRoomIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomId, includeDescendants, rooms, loadStream]);

  useEffect(() => {
    void refreshEntryCounts();
  }, [entriesLength, refreshEntryCounts]);

  if (authMode === 'unset') {
    return (
      <ErrorBoundary fallbackTitle="Start screen error">
        <StartScreen />
      </ErrorBoundary>
    );
  }

  const activeRoom = activeRoomId ? roomsById.get(activeRoomId) : undefined;

  const handleJumpToEntry = (roomId: string, entryId: string) => {
    selectRoom(roomId);
    setMobileView('stream');
    setHighlightedEntryId(entryId);
    setTimeout(() => setHighlightedEntryId(null), 2500);
  };

  return (
    <ErrorBoundary fallbackTitle="Vault encountered an unexpected error">
      <div
        className="vault-safe-x relative flex w-screen overflow-hidden"
        style={{
          height: viewport ? `${viewport.height}px` : '100dvh',
          transform: `translate3d(0, ${viewport?.offsetTop ?? 0}px, 0)`,
        }}
      >
        <div
          ref={mobileSidebarRef}
          aria-hidden={isMobileLayout && mobileView !== 'rooms'}
          inert={isMobileLayout && mobileView !== 'rooms'}
          className={`vault-mobile-rooms absolute inset-0 z-0 flex h-full w-full shrink-0 md:relative md:inset-auto md:z-auto md:w-auto ${
            mobileView === 'rooms' ? 'is-active' : 'is-covered pointer-events-none'
          }`}
        >
          <RoomSidebar
            onOpenThemeCustomizer={() => setIsAppThemeOpen(true)}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onRoomSelected={handleMobileRoomSelected}
          />
        </div>

        <main
          ref={mobileStreamRef}
          {...edgeSwipeHandlers}
          aria-hidden={isMobileLayout && mobileView !== 'stream'}
          inert={isMobileLayout && mobileView !== 'stream'}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setIsDraggingFiles(true);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDraggingFiles(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFiles(false);
            const files = Array.from(e.dataTransfer.files ?? []);
            if (files.length > 0) setDroppedFiles(files);
          }}
          style={{ backgroundColor: 'var(--vault-bg)' }}
          className={`vault-mobile-stream absolute inset-0 z-10 flex min-h-0 min-w-0 flex-col overflow-hidden shadow-2xl md:relative md:inset-auto md:flex-1 md:shadow-none ${
            mobileView === 'stream' ? 'is-active' : 'pointer-events-none'
          }`}
        >
          {isDraggingFiles && (
            <div
              className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed bg-black/50 backdrop-blur-[1px]"
              style={{ borderColor: 'var(--vault-accent)' }}
            >
              <p
                className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--vault-accent)' }}
              >
                Drop images or files to upload
              </p>
            </div>
          )}

          <RoomBreadcrumbs
            onBackMobile={handleMobileBack}
            onOpenSearch={openSearch}
            onEditActiveRoom={(room) => setHeaderRoomEditor({ mode: 'edit', room })}
            onCreateSubRoom={(parentRoom) => setHeaderRoomEditor({ mode: 'create', parentRoom })}
            onOpenWallpaper={() => setIsRoomWallpaperOpen(true)}
          />

          <StreamFilterBar
            activeFilter={filter}
            onSelectFilter={(nextFilter) => void setFilter(nextFilter, queryRoomIds)}
            showDescendantsToggle={Boolean(
              activeRoom && activeRoom.depth < 3 && rooms.some((room) => room.parentId === activeRoom.id),
            )}
            includeDescendants={includeDescendants}
            onToggleDescendants={() => setIncludeDescendants(!includeDescendants)}
          />

          <ErrorBoundary fallbackTitle="Message stream error">
            <MessageStream
              roomName={activeRoom?.name ?? 'Vault'}
              queryRoomIds={queryRoomIds}
              highlightedEntryId={highlightedEntryId}
            />
          </ErrorBoundary>

          <ComposerBar
            roomId={activeRoomId}
            keyboardOpen={viewport?.keyboardOpen ?? false}
            externalFiles={droppedFiles}
            onClearExternalFiles={() => setDroppedFiles([])}
          />
        </main>

        <SearchDrawer onJumpToEntry={handleJumpToEntry} />
      </div>

      {isAppThemeOpen && <ThemeCustomizer onClose={() => setIsAppThemeOpen(false)} />}
      {isRoomWallpaperOpen && <ThemeWallpaperModal initialScope="room" onClose={() => setIsRoomWallpaperOpen(false)} />}
      {isSettingsOpen && <VaultSettingsModal onClose={() => setIsSettingsOpen(false)} />}
      {headerRoomEditor && (
        <RoomEditorModal
          mode={headerRoomEditor.mode}
          room={headerRoomEditor.mode === 'edit' ? headerRoomEditor.room : undefined}
          parentRoom={headerRoomEditor.mode === 'create' ? headerRoomEditor.parentRoom : undefined}
          onClose={() => setHeaderRoomEditor(null)}
          onCreated={() => setMobileView('stream')}
        />
      )}
    </ErrorBoundary>
  );
}
