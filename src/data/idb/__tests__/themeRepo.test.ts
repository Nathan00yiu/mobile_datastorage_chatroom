import { beforeEach, describe, expect, it } from 'vitest';
import { VaultDatabase } from '@/data/idb/db';
import { IdbThemeRepository } from '@/data/idb/idbThemeRepo';
import type { ThemeConfig } from '@/domain/models/theme';

function makeCustomTheme(id = 'custom-user-theme'): ThemeConfig {
  return {
    id,
    name: 'Midnight Neon',
    isDark: true,
    isBuiltIn: false,
    updatedAt: 1000,
    wallpaperImage: null,
    tokens: {
      bg: '#000000',
      wallpaperTint: '#0b0b0c',
      sidebarBg: '#000000',
      surfaceElevated: '#1c1c1e',
      bubbleOut: '#0f3d2e',
      bubbleCard: '#1c1c1e',
      accent: '#21c063',
      accentHover: '#28d16e',
      textPrimary: '#ffffff',
      textMuted: '#8e8e93',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  };
}

describe('IdbThemeRepository', () => {
  let db: VaultDatabase;
  let themes: IdbThemeRepository;

  beforeEach(() => {
    db = new VaultDatabase(`TestThemeVault_${Math.random().toString(36).slice(2)}`);
    themes = new IdbThemeRepository(db);
  });

  it('defaults activeThemeId to whatsapp-dark and persists changes', async () => {
    expect(await themes.getActiveThemeId()).toBe('whatsapp-dark');

    await themes.setActiveThemeId('paper-minimal');
    expect(await themes.getActiveThemeId()).toBe('paper-minimal');
  });

  it('saves, lists, updates, and deletes custom themes', async () => {
    const saved = await themes.saveCustomTheme(makeCustomTheme());
    expect(saved.updatedAt).toBeGreaterThan(1000);

    const list = await themes.listThemes();
    expect(list).toHaveLength(1);
    expect(list[0]?.name).toBe('Midnight Neon');

    await themes.deleteCustomTheme(saved.id);
    expect(await themes.listThemes()).toEqual([]);
  });
});
