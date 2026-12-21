import type { Entry } from '@/domain/models/entry';
import type { Room } from '@/domain/models/room';

export interface SyncDeltaBundle {
  rooms: Room[];
  entries: Entry[];
  syncedAt: number;
}

/**
 * SyncAdapter contract for optional cloud backup/sync (e.g., Google Drive appDataFolder).
 * IndexedDB remains the single source of truth for local-first 60fps reads/writes.
 */
export interface SyncAdapter {
  readonly providerName: string;
  isSignedIn(): Promise<boolean>;
  pullChanges(sinceTimestamp: number): Promise<SyncDeltaBundle>;
  pushChanges(delta: SyncDeltaBundle): Promise<{ syncedAt: number }>;
}

export const noopLocalSyncAdapter: SyncAdapter = {
  providerName: 'local-only',
  async isSignedIn() {
    return false;
  },
  async pullChanges(sinceTimestamp: number) {
    return { rooms: [], entries: [], syncedAt: sinceTimestamp };
  },
  async pushChanges() {
    return { syncedAt: Date.now() };
  },
};
