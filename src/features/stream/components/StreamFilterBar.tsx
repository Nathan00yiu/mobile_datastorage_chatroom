import type { StreamFilter } from '@/data/repositories/types';

const FILTERS: Array<{ id: StreamFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'code', label: 'Code' },
  { id: 'links', label: 'Links' },
  { id: 'media', label: 'Media' },
  { id: 'checklist', label: 'Checklists' },
  { id: 'starred', label: 'Starred' },
  { id: 'pinned', label: 'Pinned' },
];

export function StreamFilterBar({
  activeFilter,
  onSelectFilter,
}: {
  activeFilter: StreamFilter;
  onSelectFilter: (filter: StreamFilter) => void;
}) {
  return (
    <div
      className="vault-chrome flex items-center gap-1.5 overflow-x-auto border-b px-4 py-2"
      style={{
        backgroundColor: 'var(--vault-sidebar-bg)',
        borderColor: 'var(--vault-border)',
      }}
    >
      {FILTERS.map((f) => {
        const active = activeFilter === f.id;
        return (
          <button
            key={f.id}
            type="button"
            onClick={() => onSelectFilter(f.id)}
            className="vault-interactive shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors"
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
