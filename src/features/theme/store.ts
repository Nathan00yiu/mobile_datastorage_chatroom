import { create } from 'zustand';
import { getRepositories } from '@/data/repositories/container';
import type { ThemeConfig, ThemeTokens } from '@/domain/models/theme';
import { PRESET_THEMES } from './presets';

export function applyThemeTokensToRoot(tokens: ThemeTokens): void {
  const root = document.documentElement.style;
  root.setProperty('--vault-bg', tokens.bg);
  root.setProperty('--vault-wallpaper-tint', tokens.wallpaperTint);
  root.setProperty('--vault-sidebar-bg', tokens.sidebarBg);
  root.setProperty('--vault-surface-elevated', tokens.surfaceElevated);
  root.setProperty('--vault-bubble-out', tokens.bubbleOut);
  root.setProperty('--vault-bubble-card', tokens.bubbleCard);
  root.setProperty('--vault-accent', tokens.accent);
  root.setProperty('--vault-accent-hover', tokens.accentHover);
  root.setProperty('--vault-text-primary', tokens.textPrimary);
  root.setProperty('--vault-text-muted', tokens.textMuted);
  root.setProperty('--vault-border', tokens.border);

  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', tokens.sidebarBg);
  }
}

interface ThemeState {
  themes: ThemeConfig[];
  activeThemeId: string;
  loadTheme: () => Promise<void>;
  setActiveTheme: (id: string) => Promise<void>;
  saveCustomTheme: (
    partialTokens: Partial<ThemeTokens>,
    wallpaperImage?: string | null,
    options?: { name?: string; isDark?: boolean },
  ) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  themes: PRESET_THEMES,
  activeThemeId: 'whatsapp-dark',

  loadTheme: async () => {
    const repo = getRepositories().themes;
    const [customThemes, activeId] = await Promise.all([
      repo.listThemes(),
      repo.getActiveThemeId(),
    ]);
    const all = [...PRESET_THEMES, ...customThemes];
    const active = all.find((t) => t.id === activeId) ?? PRESET_THEMES[0]!;
    applyThemeTokensToRoot(active.tokens);
    set({ themes: all, activeThemeId: active.id });
  },

  setActiveTheme: async (id) => {
    const theme = get().themes.find((t) => t.id === id);
    if (!theme) return;
    applyThemeTokensToRoot(theme.tokens);
    set({ activeThemeId: id });
    await getRepositories().themes.setActiveThemeId(id);
  },

  saveCustomTheme: async (partialTokens, wallpaperImage = null, options) => {
    const current = get().themes.find((t) => t.id === get().activeThemeId) ?? PRESET_THEMES[0]!;
    const custom: ThemeConfig = {
      id: 'custom-user-theme',
      name: options?.name?.trim() || 'Custom Theme',
      isDark: options?.isDark ?? current.isDark,
      isBuiltIn: false,
      tokens: { ...current.tokens, ...partialTokens },
      wallpaperImage,
      updatedAt: Date.now(),
    };
    const saved = await getRepositories().themes.saveCustomTheme(custom);
    const withoutPrev = get().themes.filter((t) => t.id !== saved.id);
    const nextThemes = [...withoutPrev, saved];
    applyThemeTokensToRoot(saved.tokens);
    set({ themes: nextThemes, activeThemeId: saved.id });
    await getRepositories().themes.setActiveThemeId(saved.id);
  },
}));
