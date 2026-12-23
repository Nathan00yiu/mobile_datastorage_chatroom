import { Search, X } from 'lucide-react';
import { useEffect } from 'react';
import { isDescendantPath } from '@/domain/tree/materializedPath';
import { useRoomsStore } from '@/features/rooms/store';
import { useSearchStore, type SearchScope } from '@/features/search/store';

export function SearchDrawer({ onJumpToEntry }: { onJumpToEntry: (roomId: string, entryId: string) => void }) {
  const isOpen = useSearchStore((s) => s.isOpen);
  const query = useSearchStore((s) => s.query);
  const scope = useSearchStore((s) => s.scope);
  const results = useSearchStore((s) => s.results);
  const isSearching = useSearchStore((s) => s.isSearching);
  const closeSearch = useSearchStore((s) => s.closeSearch);
  const setQuery = useSearchStore((s) => s.setQuery);
  const setScope = useSearchStore((s) => s.setScope);
  const runSearch = useSearchStore((s) => s.runSearch);

  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const rooms = useRoomsStore((s) => s.rooms);
  const roomsById = useRoomsStore((s) => s.roomsById);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      let roomIds: string[] | undefined;
      if (scope === 'room' && activeRoomId) {
        roomIds = [activeRoomId];
      } else if (scope === 'descendants' && activeRoomId) {
        const active = roomsById.get(activeRoomId);
        if (active) {
          roomIds = [
            active.id,
            ...rooms.filter((r) => isDescendantPath(r.path, active.path)).map((r) => r.id),
          ];
        }
      }
      runSearch(query, roomIds);
    }, 120);
    return () => clearTimeout(timer);
  }, [isOpen, query, scope, activeRoomId, rooms, roomsById, runSearch]);

  if (!isOpen) return null;

  const scopes: Array<{ id: SearchScope; label: string }> = [
    { id: 'room', label: 'This Room' },
    { id: 'descendants', label: '+ Sub-rooms' },
    { id: 'vault', label: 'Entire Vault' },
  ];

  return (
    <aside
      aria-label="Search Vault"
      className="vault-drawer-enter vault-chrome fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l shadow-2xl lg:static lg:w-84 lg:max-w-none lg:shadow-none"
      style={{
        backgroundColor: 'var(--vault-sidebar-bg)',
        borderColor: 'var(--vault-border)',
        color: 'var(--vault-text-primary)',
      }}
    >
      <header
        className="vault-safe-top flex min-h-14 items-center justify-between border-b px-4"
        style={{
          backgroundColor: 'var(--vault-bg)',
          borderColor: 'var(--vault-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4" style={{ color: 'var(--vault-accent)' }} />
          <h3 className="text-sm font-semibold">Search Vault</h3>
        </div>
        <button
          type="button"
          onClick={closeSearch}
          aria-label="Close search"
          className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="space-y-2.5 border-b p-3" style={{ borderColor: 'var(--vault-border)' }}>
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search text or #tags..."
          className="vault-selectable-text min-h-11 w-full rounded-lg px-3 py-2 text-sm outline-none"
          style={{
            backgroundColor: 'var(--vault-surface-elevated)',
            color: 'var(--vault-text-primary)',
          }}
        />
        <div className="flex gap-1.5">
          {scopes.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              className="vault-interactive min-h-11 min-w-11 flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor:
                  scope === s.id ? 'var(--vault-accent)' : 'var(--vault-surface-elevated)',
                color: scope === s.id ? '#ffffff' : 'var(--vault-text-muted)',
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="vault-scroll-pane flex-1 space-y-2 overflow-y-auto p-3">
        {isSearching && (
          <div role="status" aria-label="Searching notes" className="space-y-2">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-xl border"
                style={{
                  borderColor: 'var(--vault-border)',
                  backgroundColor: 'var(--vault-surface-elevated)',
                }}
              />
            ))}
          </div>
        )}
        {!isSearching && !query.trim() && (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <Search className="mb-2 h-6 w-6 opacity-50" style={{ color: 'var(--vault-text-muted)' }} />
            <p className="text-xs font-medium" style={{ color: 'var(--vault-text-primary)' }}>
              Search saved notes
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--vault-text-muted)' }}>
              Type keywords or #tags to jump straight to any message.
            </p>
          </div>
        )}
        {!isSearching && query.trim() && results.length === 0 && (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--vault-text-primary)' }}>
              No matching entries found.
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--vault-text-muted)' }}>
              Try another keyword or expand your search scope.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {scope !== 'vault' && (
                <button
                  type="button"
                  onClick={() => setScope('vault')}
                  className="vault-interactive min-h-11 rounded-xl px-3.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--vault-accent)' }}
                >
                  Search Entire Vault
                </button>
              )}
              <button
                type="button"
                onClick={() => setQuery('')}
                className="vault-interactive min-h-11 rounded-xl border px-3.5 text-xs font-medium hover:bg-white/5"
                style={{
                  borderColor: 'var(--vault-border)',
                  color: 'var(--vault-text-primary)',
                }}
              >
                Clear search
              </button>
            </div>
          </div>
        )}
        {results.map((hit) => {
          const room = roomsById.get(hit.roomId);
          return (
            <button
              key={hit.id}
              type="button"
              onClick={() => onJumpToEntry(hit.roomId, hit.id)}
              className="vault-interactive block min-h-11 w-full rounded-xl border p-2.5 text-left transition-colors hover:bg-white/5"
              style={{
                borderColor: 'var(--vault-border)',
                backgroundColor: 'var(--vault-surface-elevated)',
              }}
            >
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium" style={{ color: 'var(--vault-accent)' }}>
                  {room ? `${room.icon} ${room.name}` : 'Room'}
                </span>
                <span style={{ color: 'var(--vault-text-muted)' }}>
                  {new Date(hit.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="line-clamp-3 text-xs leading-relaxed">{hit.content}</p>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
