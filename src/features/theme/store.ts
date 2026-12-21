import { create } from 'zustand';
import { getRepositories } from '@/data/repositories/container';
import type { ThemeConfig, ThemeTokens } from '@/domain/models/theme';
import { PRESET_THEMES } from './presets';

export const CUSTOM_THEME_ID = 'custom-user-theme';

export function applyThemeTokensToRoot(
  tokens: ThemeTokens,
  wallpaperImage?: string | null,
): void {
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

  if (wallpaperImage) {
    root.setProperty('--vault-wallpaper-image', `url("${wallpaperImage}")`);
    root.setProperty('--vault-wallpaper-size', 'cover');
    root.setProperty('--vault-wallpaper-repeat', 'no-repeat');
  } else {
    root.removeProperty('--vault-wallpaper-image');
    root.removeProperty('--vault-wallpaper-size');
    root.removeProperty('--vault-wallpaper-repeat');
  }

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
    tokensPatch: Partial<ThemeTokens>,
    wallpaperImage?: string | null,
    isDark?: boolean,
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
    applyThemeTokensToRoot(active.tokens, active.wallpaperImage);
    set({ themes: all, activeThemeId: active.id });
  },

  setActiveTheme: async (id) => {
    const theme = get().themes.find((t) => t.id === id);
    if (!theme) return;
    applyThemeTokensToRoot(theme.tokens, theme.wallpaperImage);
    set({ activeThemeId: id });
    await getRepositories().themes.setActiveThemeId(id);
  },

  saveCustomTheme: async (tokensPatch, wallpaperImage, isDark) => {
    const current =
      get().themes.find((t) => t.id === get().activeThemeId) ?? PRESET_THEMES[0]!;
    const nextConfig: ThemeConfig = {
      id: CUSTOM_THEME_ID,
      name: 'Custom Theme',
      isDark: isDark ?? current.isDark,
      isBuiltIn: false,
      tokens: {
        ...current.tokens,
        ...tokensPatch,
      },
      wallpaperImage:
        wallpaperImage !== undefined ? wallpaperImage : (current.wallpaperImage ?? null),
      updatedAt: Date.now(),
    };

    const saved = await getRepositories().themes.saveCustomTheme(nextConfig);
    await getRepositories().themes.setActiveThemeId(saved.id);
    applyThemeTokensToRoot(saved.tokens, saved.wallpaperImage);

    const others = get().themes.filter((t) => t.id !== CUSTOM_THEME_ID);
    set({ themes: [...others, saved], activeThemeId: saved.id });
  },
}));
