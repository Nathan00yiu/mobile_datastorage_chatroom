import { Check, Palette, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ThemeTokens } from '@/domain/models/theme';
import { applyThemeTokensToRoot, useThemeStore } from '@/features/theme/store';
import { getContrastRatio, getWcagGrade } from '@/utils/contrast';
import { useAnimatedDismiss } from '@/utils/useAnimatedDismiss';

const COLOR_FIELDS: Array<{ key: keyof ThemeTokens; label: string }> = [
  { key: 'accent', label: 'Accent' },
  { key: 'bubbleOut', label: 'Outgoing Bubble' },
  { key: 'bubbleCard', label: 'Card Surface' },
  { key: 'wallpaperTint', label: 'Stream Wallpaper' },
  { key: 'sidebarBg', label: 'Sidebar' },
  { key: 'textPrimary', label: 'Primary Text' },
];

export function ThemeCustomizer({ onClose }: { onClose: () => void }) {
  const themes = useThemeStore((s) => s.themes);
  const activeThemeId = useThemeStore((s) => s.activeThemeId);
  const setActiveTheme = useThemeStore((s) => s.setActiveTheme);
  const saveCustomTheme = useThemeStore((s) => s.saveCustomTheme);
  const { isDismissing, dismiss } = useAnimatedDismiss(onClose);

  const activeTheme = themes.find((t) => t.id === activeThemeId) ?? themes[0]!;
  const [draftTokens, setDraftTokens] = useState<ThemeTokens>(activeTheme.tokens);
  const [isDark, setIsDark] = useState<boolean>(activeTheme.isDark);
  const [savedNotice, setSavedNotice] = useState(false);
  const savedNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committedThemeRef = useRef({ tokens: activeTheme.tokens, isDark: activeTheme.isDark });

  useEffect(() => {
    committedThemeRef.current = { tokens: activeTheme.tokens, isDark: activeTheme.isDark };
  }, [activeTheme]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        applyThemeTokensToRoot(committedThemeRef.current.tokens, committedThemeRef.current.isDark);
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (savedNoticeTimerRef.current) clearTimeout(savedNoticeTimerRef.current);
      // Revert any unsaved live preview tokens on unmount (e.g., closed externally via Escape)
      applyThemeTokensToRoot(committedThemeRef.current.tokens, committedThemeRef.current.isDark);
    };
  }, [dismiss]);

  const handleSelectPreset = async (id: string) => {
    await setActiveTheme(id);
    const next = themes.find((t) => t.id === id);
    if (next) {
      committedThemeRef.current = { tokens: next.tokens, isDark: next.isDark };
      setDraftTokens(next.tokens);
      setIsDark(next.isDark);
    }
  };

  const handleTokenChange = (key: keyof ThemeTokens, value: string) => {
    const next = { ...draftTokens, [key]: value };
    setDraftTokens(next);
    // Live 60fps CSS variable update without waiting for IDB
    applyThemeTokensToRoot(next, isDark);
  };

  const handleSaveCustom = async () => {
    await saveCustomTheme(draftTokens, activeTheme.wallpaperImage ?? null, {
      name: 'Custom Theme',
      isDark,
    });
    committedThemeRef.current = { tokens: draftTokens, isDark };
    setSavedNotice(true);
    if (savedNoticeTimerRef.current) clearTimeout(savedNoticeTimerRef.current);
    savedNoticeTimerRef.current = setTimeout(() => setSavedNotice(false), 1500);
  };

  const handleClose = () => {
    applyThemeTokensToRoot(committedThemeRef.current.tokens, committedThemeRef.current.isDark);
    dismiss();
  };

  const bubbleContrast = getContrastRatio(draftTokens.textPrimary, draftTokens.bubbleOut);
  const wallpaperContrast = getContrastRatio(draftTokens.textPrimary, draftTokens.wallpaperTint);
  const bubbleGrade = bubbleContrast !== null ? getWcagGrade(bubbleContrast) : null;

  return (
    <div
      className={`vault-modal-backdrop vault-chrome fixed inset-0 z-50 flex items-center justify-center p-4 ${
        isDismissing ? 'vault-modal-backdrop-exit' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-customizer-title"
      onClick={handleClose}
    >
      <div
        className={`vault-modal-panel vault-scroll-pane max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border p-5 ${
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
            <h3 id="theme-customizer-title" className="text-base font-semibold">
              Theme &amp; Colors
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close theme customizer"
            className="vault-interactive flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4">
          <p className="mb-2 text-xs font-medium" style={{ color: 'var(--vault-text-muted)' }}>
            Presets
          </p>
          <div className="grid grid-cols-2 gap-2">
            {themes.map((t) => {
              const selected = t.id === activeThemeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void handleSelectPreset(t.id)}
                  className="vault-interactive flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] leading-tight font-medium transition-colors sm:text-xs"
                  style={{
                    borderColor: selected ? 'var(--vault-accent)' : 'var(--vault-border)',
                    backgroundColor: 'var(--vault-surface-elevated)',
                  }}
                >
                  <span>{t.name}</span>
                  <span
                    className="ml-2 h-4 w-4 shrink-0 rounded-full border"
                    style={{
                      backgroundColor: t.tokens.accent,
                      borderColor: 'var(--vault-border)',
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium" style={{ color: 'var(--vault-text-muted)' }}>
              Custom Tokens
            </p>
            {bubbleContrast !== null && bubbleGrade && (
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor:
                    bubbleGrade === 'Low' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.18)',
                  color: bubbleGrade === 'Low' ? '#f87171' : '#34d399',
                }}
              >
                Bubble Contrast: {bubbleContrast.toFixed(1)}:1 ({bubbleGrade})
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {COLOR_FIELDS.map(({ key, label }) => (
              <label
                key={key}
                className="flex min-h-[44px] items-center justify-between rounded-lg border px-3 py-1.5 text-xs"
                style={{
                  borderColor: 'var(--vault-border)',
                  backgroundColor: 'var(--vault-surface-elevated)',
                }}
              >
                <span>{label}</span>
                <input
                  type="color"
                  value={draftTokens[key].startsWith('#') ? draftTokens[key] : '#00a884'}
                  onChange={(e) => handleTokenChange(key, e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            ))}
          </div>

          {wallpaperContrast !== null && wallpaperContrast < 4.5 && (
            <p className="mt-2 text-xs text-amber-400">
              Warning: Primary text vs. wallpaper contrast is {wallpaperContrast.toFixed(1)}:1 (below
              4.5:1 AA).
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="vault-interactive min-h-11 rounded-xl px-3.5 text-xs font-medium hover:bg-white/5"
            style={{ color: 'var(--vault-text-muted)' }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => void handleSaveCustom()}
            className="vault-interactive flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--vault-accent)' }}
          >
            {savedNotice && <Check className="h-3.5 w-3.5" />}
            <span>{savedNotice ? 'Saved' : 'Save Custom Theme'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
