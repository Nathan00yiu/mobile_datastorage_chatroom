import type { Entry } from '@/domain/models/entry';
import type { Room } from '@/domain/models/room';
import type { SyncAdapter, SyncDeltaBundle } from './syncAdapter';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const VAULT_SNAPSHOT_FILENAME = 'self-chat-vault-sync.json';

interface DriveFileListResponse {
  files?: Array<{ id: string; name: string; modifiedTime?: string }>;
}

/**
 * Google Drive `appDataFolder` SyncAdapter.
 * Stores encrypted/private vault delta snapshots in the hidden app-specific Drive folder.
 */
export class GoogleDriveSyncAdapter implements SyncAdapter {
  readonly providerName = 'google-drive-appdata';
  private accessToken: string | null = null;
  private expiresAt = 0;

  setSession(accessToken: string | null, expiresAt = 0): void {
    this.accessToken = accessToken;
    this.expiresAt = expiresAt;
  }

  async isSignedIn(): Promise<boolean> {
    return Boolean(this.accessToken && Date.now() < this.expiresAt);
  }

  private getAuthHeaders(): Record<string, string> {
    if (!this.accessToken || Date.now() >= this.expiresAt) {
      throw new Error('Google Drive session expired. Please reconnect in Settings.');
    }
    return { Authorization: `Bearer ${this.accessToken}` };
  }

  private async findSnapshotFileId(): Promise<string | null> {
    const url = `${DRIVE_FILES_API}?spaces=appDataFolder&q=name='${VAULT_SNAPSHOT_FILENAME}' and trashed=false&fields=files(id,name,modifiedTime)`;
    const res = await fetch(url, { headers: this.getAuthHeaders() });
    if (!res.ok) {
      throw new Error(`Drive list failed (${res.status})`);
    }
    const data = (await res.json()) as DriveFileListResponse;
    return data.files?.[0]?.id ?? null;
  }

  async pullChanges(sinceTimestamp: number): Promise<SyncDeltaBundle> {
    const fileId = await this.findSnapshotFileId();
    if (!fileId) {
      return { rooms: [], entries: [], syncedAt: sinceTimestamp };
    }

    const res = await fetch(`${DRIVE_FILES_API}/${fileId}?alt=media`, {
      headers: this.getAuthHeaders(),
    });
    if (!res.ok) {
      throw new Error(`Drive download failed (${res.status})`);
    }

    const payload = (await res.json()) as Partial<SyncDeltaBundle>;
    const rooms = Array.isArray(payload.rooms)
      ? (payload.rooms as Room[]).filter((r) => r.updatedAt > sinceTimestamp)
      : [];
    const entries = Array.isArray(payload.entries)
      ? (payload.entries as Entry[]).filter((e) => e.updatedAt > sinceTimestamp)
      : [];

    return {
      rooms,
      entries,
      syncedAt: payload.syncedAt ?? Date.now(),
    };
  }

  async pushChanges(delta: SyncDeltaBundle): Promise<{ syncedAt: number }> {
    const existingFileId = await this.findSnapshotFileId();
    const jsonBody = JSON.stringify(delta);

    if (existingFileId) {
      const res = await fetch(`${DRIVE_UPLOAD_API}/${existingFileId}?uploadType=media`, {
        method: 'PATCH',
        headers: {
          ...this.getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: jsonBody,
      });
      if (!res.ok) {
        throw new Error(`Drive PATCH failed (${res.status})`);
      }
      return { syncedAt: Date.now() };
    }

    // Multipart upload for creating file inside hidden appDataFolder
    const boundary = `vault_boundary_${Date.now()}`;
    const metadata = JSON.stringify({
      name: VAULT_SNAPSHOT_FILENAME,
      parents: ['appDataFolder'],
    });
    const multipartBody = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      'Content-Type: application/json',
      '',
      jsonBody,
      `--${boundary}--`,
    ].join('\r\n');

    const res = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart`, {
      method: 'POST',
      headers: {
        ...this.getAuthHeaders(),
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });
    if (!res.ok) {
      throw new Error(`Drive multipart create failed (${res.status})`);
    }
    return { syncedAt: Date.now() };
  }
}

export const googleDriveSyncAdapter = new GoogleDriveSyncAdapter();
