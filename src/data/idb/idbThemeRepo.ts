import type { ThemeConfig } from '@/domain/models/theme';
import type { ThemeRepository } from '../repositories/types';
import { db, type VaultDatabase } from './db';

const ACTIVE_THEME_META_KEY = 'activeThemeId';

export class IdbThemeRepository implements ThemeRepository {
  private readonly database: VaultDatabase;

  constructor(database: VaultDatabase = db) {
    this.database = database;
  }

  async listThemes(): Promise<ThemeConfig[]> {
    return this.database.themes.toArray();
  }

  async getActiveThemeId(): Promise<string> {
    const record = await this.database.meta.get(ACTIVE_THEME_META_KEY);
    return typeof record?.value === 'string' ? record.value : 'whatsapp-dark';
  }

  async setActiveThemeId(id: string): Promise<void> {
    await this.database.meta.put({ key: ACTIVE_THEME_META_KEY, value: id });
  }

  async saveCustomTheme(theme: ThemeConfig): Promise<ThemeConfig> {
    const next = { ...theme, updatedAt: Date.now() };
    await this.database.themes.put(next);
    return next;
  }

  async deleteCustomTheme(id: string): Promise<void> {
    await this.database.themes.delete(id);
  }
}
