import { FolderInput, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Room } from '@/domain/models/room';
import { assertCanMoveRoom } from '@/domain/tree/depthGuard';
import { useRoomsStore } from '@/features/rooms/store';
import { useAnimatedDismiss } from '@/utils/useAnimatedDismiss';

interface MoveRoomModalProps {
  room: Room;
  onClose: () => void;
}

export function MoveRoomModal({ room, onClose }: MoveRoomModalProps) {
  const rooms = useRoomsStore((s) => s.rooms);
  const moveRoom = useRoomsStore((s) => s.moveRoom);
  const { isDismissing, dismiss } = useAnimatedDismiss(onClose);
  const [error, setError] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismiss]);

  const canMoveTo = (targetParent: Room | null): { allowed: boolean; reason?: string } => {
    if (targetParent?.id === room.parentId || (!targetParent && room.parentId === null)) {
      return { allowed: false, reason: 'Current parent' };
    }
    try {
      assertCanMoveRoom(room, targetParent, rooms);
      return { allowed: true };
    } catch (err) {
      return { allowed: false, reason: err instanceof Error ? err.message : 'Invalid target' };
    }
  };

  const handleMove = async (targetParentId: string | null) => {
    setIsMoving(true);
    setError(null);
    try {
      await moveRoom(room.id, targetParentId);
      dismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to move room');
      setIsMoving(false);
    }
  };

  const rootCheck = canMoveTo(null);

  return (
    <div
      className={`vault-modal-backdrop vault-chrome fixed inset-0 z-50 flex items-center justify-center p-4 ${
        isDismissing ? 'vault-modal-backdrop-exit' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="move-room-title"
      onClick={dismiss}
    >
      <div
        className={`vault-modal-panel w-full max-w-md rounded-2xl border p-5 ${
          isDismissing ? 'vault-modal-panel-exit' : ''
        }`}
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
          color: 'var(--vault-text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderInput className="h-5 w-5" style={{ color: 'var(--vault-accent)' }} />
            <h3 id="move-room-title" className="text-base font-semibold">
              Move &ldquo;{room.name}&rdquo;
            </h3>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close modal"
            className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <p className="mb-3 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-400">{error}</p>
        )}

        <div className="vault-scroll-pane max-h-72 space-y-1.5 overflow-y-auto pr-1">
          <button
            type="button"
            disabled={!rootCheck.allowed || isMoving}
            onClick={() => handleMove(null)}
            className="vault-interactive flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:opacity-40"
            style={{
              borderColor: 'var(--vault-border)',
              backgroundColor: 'var(--vault-surface-elevated)',
            }}
          >
            <span className="font-medium">📁 Top-level (Level 1)</span>
            {!rootCheck.allowed && (
              <span className="text-xs" style={{ color: 'var(--vault-text-muted)' }}>
                {rootCheck.reason}
              </span>
            )}
          </button>

          {rooms
            .filter((r) => !r.isArchived)
            .map((candidate) => {
              const check = canMoveTo(candidate);
              return (
                <button
                  key={candidate.id}
                  type="button"
                  disabled={!check.allowed || isMoving}
                  onClick={() => handleMove(candidate.id)}
                  className="vault-interactive flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-white/5 disabled:opacity-35"
                  style={{
                    borderColor: 'var(--vault-border)',
                    paddingLeft: `${12 + (candidate.depth - 1) * 14}px`,
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span>{candidate.icon}</span>
                    <span className="truncate">{candidate.name}</span>
                    <span className="text-[11px]" style={{ color: 'var(--vault-text-muted)' }}>
                      L{candidate.depth}
                    </span>
                  </span>
                  {!check.allowed && (
                    <span
                      className="ml-2 shrink-0 text-[11px]"
                      style={{ color: 'var(--vault-text-muted)' }}
                    >
                      {check.reason === 'Current parent' ? 'Current' : 'Blocked'}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
