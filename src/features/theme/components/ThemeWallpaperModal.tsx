import { ImagePlus, Palette, RotateCcw, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useRoomsStore } from '@/features/rooms/store';
import { PRESET_THEMES } from '@/features/theme/presets';
import { useThemeStore } from '@/features/theme/store';
import { useAnimatedDismiss } from '@/utils/useAnimatedDismiss';

const BG_SWATCHES = ['#0d1921', '#1b2836', '#1f1b2e', '#14261c', '#efeae2', '#e8eef5', '#fceee9'];
const BUBBLE_SWATCHES = ['#005c4b', '#1d4ed8', '#6d28d9', '#9f1239', '#d9fdd3', '#dbeafe'];
const ACCENT_SWATCHES = ['#00a884', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b'];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export function ThemeWallpaperModal({
  onClose,
  initialScope,
}: {
  onClose: () => void;
  initialScope?: 'global' | 'room';
}) {
  const themes = useThemeStore((s) => s.themes);
  const activeThemeId = useThemeStore((s) => s.activeThemeId);
  const setActiveTheme = useThemeStore((s) => s.setActiveTheme);
  const saveCustomTheme = useThemeStore((s) => s.saveCustomTheme);
  const { isDismissing, dismiss } = useAnimatedDismiss(onClose);

  const activeRoomId = useRoomsStore((s) => s.activeRoomId);
  const roomsById = useRoomsStore((s) => s.roomsById);
  const updateRoom = useRoomsStore((s) => s.updateRoom);
  const activeRoom = activeRoomId ? roomsById.get(activeRoomId) : undefined;

  const activeTheme = themes.find((t) => t.id === activeThemeId) ?? PRESET_THEMES[0]!;

  const [scope, setScope] = useState<'global' | 'room'>(
    initialScope ??
      (activeRoom && (activeRoom.wallpaperColor || activeRoom.wallpaperImage) ? 'room' : 'global'),
  );
  const [bgColor, setBgColor] = useState(
    scope === 'room' && activeRoom?.wallpaperColor
      ? activeRoom.wallpaperColor
      : activeTheme.tokens.wallpaperTint,
  );
  const [bubbleColor, setBubbleColor] = useState(activeTheme.tokens.bubbleOut);
  const [accentColor, setAccentColor] = useState(activeTheme.tokens.accent);
  const [wallpaperImage, setWallpaperImage] = useState<string | null>(
    scope === 'room'
      ? (activeRoom?.wallpaperImage ?? null)
      : (activeTheme.wallpaperImage ?? null),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setWallpaperImage(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load wallpaper image.');
    }
  };

  const handleApply = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      if (scope === 'room' && activeRoom) {
        await updateRoom(activeRoom.id, {
          wallpaperColor: bgColor,
          wallpaperImage,
        });
      } else {
        await saveCustomTheme(
          {
            wallpaperTint: bgColor,
            bubbleOut: bubbleColor,
            accent: accentColor,
            accentHover: accentColor,
          },
          wallpaperImage,
        );
      }
      dismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save wallpaper settings.');
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      if (scope === 'room' && activeRoom) {
        await updateRoom(activeRoom.id, {
          wallpaperColor: null,
          wallpaperImage: null,
        });
      } else {
        await setActiveTheme('whatsapp-dark');
      }
      dismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset wallpaper.');
      setIsSaving(false);
    }
  };

  return (
    <div
      className={`vault-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 ${
        isDismissing ? 'vault-modal-backdrop-exit' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallpaper-modal-title"
      onClick={dismiss}
    >
      <div
        className={`vault-modal-panel vault-scroll-pane max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border p-5 ${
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
            <Palette className="h-5 w-5" style={{ color: 'var(--vault-accent)' }} />
            <h2 id="wallpaper-modal-title" className="text-base font-semibold">
              Background &amp; Theme
            </h2>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close theme modal"
            className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:opacity-80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--vault-danger-soft)',
              color: 'var(--vault-danger)',
            }}
          >
            {error}
          </p>
        )}

        <div className="space-y-4">
          {activeRoom && (
            <div
              className="grid grid-cols-2 gap-1.5 rounded-xl p-1"
              style={{ backgroundColor: 'var(--vault-surface-elevated)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setScope('global');
                  setBgColor(activeTheme.tokens.wallpaperTint);
                  setWallpaperImage(activeTheme.wallpaperImage ?? null);
                }}
                className="vault-interactive min-h-11 rounded-lg py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: scope === 'global' ? 'var(--vault-accent)' : 'transparent',
                  color: scope === 'global' ? '#fff' : 'var(--vault-text-muted)',
                }}
              >
                Global Wallpaper
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('room');
                  setBgColor(activeRoom.wallpaperColor ?? activeTheme.tokens.wallpaperTint);
                  setWallpaperImage(activeRoom.wallpaperImage ?? null);
                }}
                className="vault-interactive min-h-11 min-w-11 truncate rounded-lg px-2 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: scope === 'room' ? 'var(--vault-accent)' : 'transparent',
                  color: scope === 'room' ? '#fff' : 'var(--vault-text-muted)',
                }}
              >
                Only {activeRoom.icon} {activeRoom.name}
              </button>
            </div>
          )}

          {scope === 'global' && (
            <div>
              <p className="mb-1.5 text-xs font-medium" style={{ color: 'var(--vault-text-muted)' }}>
                Quick Presets
              </p>
              <div className="grid grid-cols-2 gap-2">
                {PRESET_THEMES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      void setActiveTheme(preset.id);
                      setBgColor(preset.tokens.wallpaperTint);
                      setBubbleColor(preset.tokens.bubbleOut);
                      setAccentColor(preset.tokens.accent);
                      setWallpaperImage(null);
                    }}
                    className="vault-interactive flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] leading-tight font-medium sm:text-xs"
                    style={{
                      borderColor:
                        activeThemeId === preset.id
                          ? 'var(--vault-accent)'
                          : 'var(--vault-border)',
                      backgroundColor: 'var(--vault-surface-elevated)',
                    }}
                  >
                    <span>
                      {preset.isDark ? '🌙 ' : '☀️ '}
                      {preset.name}
                    </span>
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border"
                      style={{
                        backgroundColor: preset.tokens.accent,
                        borderColor: 'var(--vault-border)',
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--vault-text-muted)' }}>
                Background Color
              </span>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                aria-label="Pick background color"
                className="h-11 w-11 cursor-pointer rounded border-0 bg-transparent"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {BG_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBgColor(c)}
                  aria-label={`Background ${c}`}
                  className="vault-interactive h-11 w-11 rounded-full border-2"
                  style={{
                    backgroundColor: c,
                    borderColor: bgColor === c ? 'var(--vault-accent)' : 'var(--vault-border)',
                  }}
                />
              ))}
            </div>
          </div>

          {scope === 'global' && (
            <>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className="text-xs font-medium"
                    style={{ color: 'var(--vault-text-muted)' }}
                  >
                    Message Bubble Color
                  </span>
                  <input
                    type="color"
                    value={bubbleColor}
                    onChange={(e) => setBubbleColor(e.target.value)}
                    aria-label="Pick bubble color"
                    className="h-11 w-11 cursor-pointer rounded border-0 bg-transparent"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {BUBBLE_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBubbleColor(c)}
                      aria-label={`Bubble ${c}`}
                      className="vault-interactive h-11 w-11 rounded-full border-2"
                      style={{
                        backgroundColor: c,
                        borderColor:
                          bubbleColor === c ? 'var(--vault-accent)' : 'var(--vault-border)',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className="text-xs font-medium"
                    style={{ color: 'var(--vault-text-muted)' }}
                  >
                    Accent Color
                  </span>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    aria-label="Pick accent color"
                    className="h-11 w-11 cursor-pointer rounded border-0 bg-transparent"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAccentColor(c)}
                      aria-label={`Accent ${c}`}
                      className="vault-interactive h-11 w-11 rounded-full border-2"
                      style={{
                        backgroundColor: c,
                        borderColor:
                          accentColor === c ? '#ffffff' : 'var(--vault-border)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <span
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              Custom Wallpaper Image
            </span>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="vault-interactive flex min-h-11 min-w-11 flex-1 items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium"
                style={{
                  borderColor: 'var(--vault-border)',
                  backgroundColor: 'var(--vault-surface-elevated)',
                }}
              >
                <ImagePlus className="h-4 w-4" />
                {wallpaperImage ? 'Change Wallpaper Image' : 'Upload Wallpaper Image'}
              </button>
              {wallpaperImage && (
                <button
                  type="button"
                  onClick={() => setWallpaperImage(null)}
                  aria-label="Remove wallpaper image"
                  className="vault-interactive flex h-11 w-11 items-center justify-center rounded-xl border p-2 text-red-400"
                  style={{ borderColor: 'var(--vault-border)' }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            {wallpaperImage && (
              <div
                className="mt-2 h-20 w-full rounded-xl border bg-cover bg-center"
                style={{
                  backgroundImage: `url("${wallpaperImage}")`,
                  borderColor: 'var(--vault-border)',
                }}
              />
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="vault-interactive flex min-h-11 min-w-11 items-center gap-1.5 rounded-xl px-3 py-2 text-xs"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="vault-interactive min-h-11 rounded-xl px-3.5 py-2 text-xs font-medium"
              style={{ color: 'var(--vault-text-muted)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleApply()}
              className="vault-interactive min-h-11 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--vault-accent)' }}
            >
              {isSaving ? 'Applying...' : 'Apply'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
