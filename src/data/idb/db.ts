import Dexie, { type Table } from 'dexie';
import type { AttachmentMeta } from '@/domain/models/attachment';
import type { Entry } from '@/domain/models/entry';
import type { Room } from '@/domain/models/room';
import type { ThemeConfig } from '@/domain/models/theme';

export interface BlobRecord {
  id: string;
  meta: AttachmentMeta;
  data: Blob;
  thumbnail?: Blob;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}

export class VaultDatabase extends Dexie {
  rooms!: Table<Room, string>;
  entries!: Table<Entry, string>;
  blobs!: Table<BlobRecord, string>;
  themes!: Table<ThemeConfig, string>;
  meta!: Table<MetaRecord, string>;

  constructor(name = 'SelfChatVaultDB') {
    super(name);
    this.version(1).stores({
      rooms: 'id, parentId, path, depth, isPinned, isArchived, updatedAt, deletedAt',
      entries:
        'id, roomId, type, isStarred, isPinned, createdAt, updatedAt, deletedAt, [roomId+deletedAt+createdAt], [isStarred+deletedAt+createdAt], *tags',
      blobs: 'id, meta.sha256, meta.mimeType, meta.createdAt, meta.deletedAt',
      themes: 'id, updatedAt',
      meta: 'key',
    });
  }
}

export const db = new VaultDatabase();
