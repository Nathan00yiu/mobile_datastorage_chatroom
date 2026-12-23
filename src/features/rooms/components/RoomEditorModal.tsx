import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Room } from '@/domain/models/room';
import { useRoomsStore } from '@/features/rooms/store';
import { useAnimatedDismiss } from '@/utils/useAnimatedDismiss';

const EMOJI_PRESETS = [
  '💬',
  '📥',
  '📝',
  '💡',
  '📸',
  '📁',
  '🔐',
  '🚀',
  '❤️',
  '🎯',
  '📚',
  '🛠️',
  '🎨',
  '🎵',
  '🧩',
  '💼',
];

interface RoomEditorModalProps {
  mode: 'create' | 'edit';
  room?: Room;
  parentRoom?: Room | null;
  onClose: () => void;
  onCreated?: () => void;
}

export function RoomEditorModal({ mode, room, parentRoom, onClose, onCreated }: RoomEditorModalProps) {
  const createRoom = useRoomsStore((s) => s.createRoom);
  const updateRoom = useRoomsStore((s) => s.updateRoom);
  const { isDismissing, dismiss } = useAnimatedDismiss(onClose);

  const [name, setName] = useState(mode === 'edit' && room ? room.name : '');
  const [icon, setIcon] = useState(mode === 'edit' && room ? room.icon : '💬');
  const [description, setDescription] = useState(
    mode === 'edit' && room ? room.description : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const createdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (createdTimerRef.current) clearTimeout(createdTimerRef.current);
    };
  }, [dismiss]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedName = name.trim();
    const trimmedIcon = icon.trim() || '💬';
    if (!trimmedName) {
      setError('Room name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'edit' && room) {
        await updateRoom(room.id, {
          name: trimmedName,
          icon: trimmedIcon,
          description: description.trim(),
        });
      } else {
        await createRoom({
          parentId: parentRoom?.id ?? null,
          name: trimmedName,
          icon: trimmedIcon,
          description: description.trim(),
        });
      }
      dismiss();
      if (mode === 'create' && onCreated) {
        createdTimerRef.current = setTimeout(onCreated, 200);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save room');
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-editor-title"
      className={`vault-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 ${
        isDismissing ? 'vault-modal-backdrop-exit' : ''
      }`}
      onClick={dismiss}
    >
      <div
        className={`vault-modal-panel vault-scroll-pane max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-2xl border p-5 ${
          isDismissing ? 'vault-modal-panel-exit' : ''
        }`}
        style={{
          backgroundColor: 'var(--vault-sidebar-bg)',
          borderColor: 'var(--vault-border)',
          color: 'var(--vault-text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 id="room-editor-title" className="text-base font-semibold">
              {mode === 'edit'
                ? 'Edit Chat Room'
                : parentRoom
                  ? 'New Sub-Room'
                  : 'New Chat Room'}
            </h2>
            {mode === 'create' && parentRoom && (
              <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--vault-text-muted)' }}>
                Inside {parentRoom.icon} {parentRoom.name} (Level {parentRoom.depth + 1}/3)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close room editor"
            className="vault-interactive flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium" style={{ color: 'var(--vault-text-muted)' }}>
                Room Icon
              </label>
              <input
                type="text"
                value={icon}
                maxLength={8}
                onChange={(e) => setIcon(e.target.value)}
                aria-label="Custom icon"
                className="min-h-11 w-14 rounded-lg px-2 py-2 text-center text-base outline-none"
                style={{
                  backgroundColor: 'var(--vault-surface-elevated)',
                  color: 'var(--vault-text-primary)',
                }}
              />
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {EMOJI_PRESETS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setIcon(emoji)}
                  className="vault-interactive flex h-11 items-center justify-center rounded-lg text-lg transition-colors active:scale-95"
                  style={{
                    backgroundColor:
                      icon === emoji ? 'var(--vault-accent)' : 'var(--vault-surface-elevated)',
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="room-name-input"
              className="mb-1 block text-xs font-medium"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              Room Name
            </label>
            <input
              id="room-name-input"
              type="text"
              autoFocus
              maxLength={64}
              value={name}
              onChange={(e) => {
                setError(null);
                setName(e.target.value);
              }}
              placeholder="e.g. Project Ideas"
              className="min-h-11 w-full rounded-xl px-3.5 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--vault-surface-elevated)',
                color: 'var(--vault-text-primary)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="room-desc-input"
              className="mb-1 block text-xs font-medium"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              Description (optional)
            </label>
            <input
              id="room-desc-input"
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this room for?"
              className="min-h-11 w-full rounded-xl px-3.5 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--vault-surface-elevated)',
                color: 'var(--vault-text-primary)',
              }}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl px-3 py-2 text-xs"
              style={{
                backgroundColor: 'var(--vault-danger-soft)',
                color: 'var(--vault-danger)',
              }}
            >
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={dismiss}
              className="vault-interactive min-h-11 rounded-xl px-3.5 py-2 text-xs font-medium hover:bg-white/5"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="vault-interactive min-h-11 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--vault-accent)' }}
            >
              {isSubmitting ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Create Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
