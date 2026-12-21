import type { AttachmentMeta } from '@/domain/models/attachment';
import type { CreateEntryInput, Entry, EntryType, UpdateEntryInput } from '@/domain/models/entry';
import type { CreateRoomInput, Room, UpdateRoomInput } from '@/domain/models/room';
import type { ThemeConfig } from '@/domain/models/theme';

export type StreamFilter = 'all' | 'media' | 'links' | 'code' | 'checklist' | 'starred' | 'pinned';

export interface EntryQueryOptions {
  roomIds: string[];
  beforeCreatedAt?: number;
  limit: number;
  filter?: StreamFilter;
}

export interface EntryIndexRecord {
  id: string;
  roomId: string;
  type: EntryType;
  content: string;
  tags: string[];
  createdAt: number;
}

export interface RoomRepository {
  getAllActive(): Promise<Room[]>;
  getById(id: string): Promise<Room | null>;
  getDescendants(roomId: string): Promise<Room[]>;
  create(input: CreateRoomInput): Promise<Room>;
  update(id: string, patch: UpdateRoomInput): Promise<Room>;
  move(id: string, newParentId: string | null): Promise<Room[]>;
  softDelete(id: string): Promise<string[]>;
}

export interface RoomLatestPreview {
  content: string;
  createdAt: number;
  type: EntryType;
}

export interface EntryRepository {
  queryStream(options: EntryQueryOptions): Promise<{ items: Entry[]; hasMore: boolean }>;
  getCountsByRoom(): Promise<Record<string, number>>;
  getLatestByRoom(): Promise<Record<string, RoomLatestPreview>>;
  getById(id: string): Promise<Entry | null>;
  getAllForIndexing(): Promise<EntryIndexRecord[]>;
  create(input: CreateEntryInput): Promise<Entry>;
  update(id: string, patch: UpdateEntryInput): Promise<Entry>;
  softDelete(id: string): Promise<void>;
  bulkCreate(inputs: CreateEntryInput[]): Promise<Entry[]>;
}

export interface ThemeRepository {
  listThemes(): Promise<ThemeConfig[]>;
  getActiveThemeId(): Promise<string>;
  setActiveThemeId(id: string): Promise<void>;
  saveCustomTheme(theme: ThemeConfig): Promise<ThemeConfig>;
  deleteCustomTheme(id: string): Promise<void>;
}

export interface StoredBlob {
  id: string;
  meta: AttachmentMeta;
  data: Blob;
  thumbnail?: Blob;
}

export interface BlobRepository {
  saveFile(file: File): Promise<AttachmentMeta>;
  getBlob(id: string): Promise<StoredBlob | null>;
  deleteBlob(id: string): Promise<void>;
  purgeOrphaned(referencedIds: Set<string>): Promise<number>;
}
