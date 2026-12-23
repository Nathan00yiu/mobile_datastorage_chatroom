import type { StreamFilter } from '@/data/repositories/types';

const FILTERS: Array<{ id: StreamFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'code', label: 'Code' },
  { id: 'media', label: 'Media' },
  { id: 'starred', label: 'Starred' },
];

export function StreamFilterBar({
  activeFilter,
  onSelectFilter,
  showDescendantsToggle = false,
  includeDescendants = false,
  onToggleDescendants,
}: {
  activeFilter: StreamFilter;
  onSelectFilter: (filter: StreamFilter) => void;
  showDescendantsToggle?: boolean;
  includeDescendants?: boolean;
  onToggleDescendants?: () => void;
}) {
  return (
    <div
      className="vault-chrome vault-no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-4 py-2"
      style={{
        backgroundColor: 'var(--vault-sidebar-bg)',
        borderColor: 'var(--vault-border)',
      }}
    >
      {showDescendantsToggle && (
        <button
          type="button"
          aria-pressed={includeDescendants}
          onClick={onToggleDescendants}
          className="vault-interactive min-h-11 min-w-11 shrink-0 rounded-full px-3 text-xs font-medium transition-colors active:scale-[0.98]"
          style={{
            backgroundColor: includeDescendants ? 'var(--vault-accent)' : 'var(--vault-surface-elevated)',
            color: includeDescendants ? '#ffffff' : 'var(--vault-text-muted)',
          }}
        >
          {includeDescendants ? 'Viewing Descendants' : 'View All Descendants'}
        </button>
      )}
      {FILTERS.map((f) => {
        const active = activeFilter === f.id;
        return (
          <button
            key={f.id}
            type="button"
            onClick={() => onSelectFilter(f.id)}
            className="vault-interactive min-h-11 min-w-11 shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors active:scale-[0.98]"
            style={{
              backgroundColor: active ? 'var(--vault-accent)' : 'var(--vault-surface-elevated)',
              color: active ? '#ffffff' : 'var(--vault-text-muted)',
            }}
          >
            {f.label}
          </button>
        );
      })}
    </div>
  );
}
