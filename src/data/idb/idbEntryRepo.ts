import { EntityNotFoundError } from '@/domain/errors';
import {
  CreateEntryInputSchema,
  EntrySchema,
  UpdateEntryInputSchema,
  extractTags,
  type CreateEntryInput,
  type Entry,
  type UpdateEntryInput,
} from '@/domain/models/entry';
import { generateId } from '@/utils/id';
import type {
  EntryIndexRecord,
  EntryQueryOptions,
  EntryRepository,
  RoomLatestPreview,
  StreamFilter,
} from '../repositories/types';
import { db, type VaultDatabase } from './db';

function matchesFilter(entry: Entry, filter?: StreamFilter): boolean {
  if (!filter || filter === 'all') return true;
  if (filter === 'starred') return entry.isStarred;
  if (filter === 'pinned') return entry.isPinned;
  if (filter === 'links') return entry.type === 'link';
  return entry.type === filter;
}

function compareEntryDesc(a: Entry, b: Entry): number {
  if (b.createdAt !== a.createdAt) return b.createdAt - a.createdAt;
  return b.id.localeCompare(a.id);
}

export class IdbEntryRepository implements EntryRepository {
  private readonly database: VaultDatabase;

  constructor(database: VaultDatabase = db) {
    this.database = database;
  }

  async queryStream(options: EntryQueryOptions): Promise<{ items: Entry[]; hasMore: boolean }> {
    const { roomIds, beforeCreatedAt, limit, filter } = options;
    if (roomIds.length === 0) return { items: [], hasMore: false };

    const upperBound = beforeCreatedAt !== undefined ? beforeCreatedAt - 1 : Number.MAX_SAFE_INTEGER;

    // Query each room using its indexed roomId + createdAt, then k-way merge
    const perRoomResults = await Promise.all(
      roomIds.map(async (roomId) => {
        const rows = await this.database.entries
          .where('roomId')
          .equals(roomId)
          .filter((e) => e.deletedAt === null && e.createdAt <= upperBound && matchesFilter(e, filter))
          .toArray();
        rows.sort(compareEntryDesc);
        return rows.slice(0, limit + 1);
      }),
    );

    const merged = perRoomResults.flat().sort(compareEntryDesc);
    const hasMore = merged.length > limit;
    const sliced = merged.slice(0, limit).reverse(); // Chronological order (oldest -> newest)
    return { items: sliced, hasMore };
  }

  async getCountsByRoom(): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    await this.database.entries
      .filter((e) => e.deletedAt === null)
      .each((e) => {
        counts[e.roomId] = (counts[e.roomId] ?? 0) + 1;
      });
    return counts;
  }

  async getLatestByRoom(): Promise<Record<string, RoomLatestPreview>> {
    const latest: Record<string, RoomLatestPreview> = {};
    await this.database.entries
      .filter((e) => e.deletedAt === null)
      .each((e) => {
        const cur = latest[e.roomId];
        if (!cur || e.createdAt > cur.createdAt) {
          latest[e.roomId] = {
            content: e.content,
            createdAt: e.createdAt,
            type: e.type,
          };
        }
      });
    return latest;
  }

  async getById(id: string): Promise<Entry | null> {
    const entry = await this.database.entries.get(id);
    if (!entry || entry.deletedAt !== null) return null;
    return entry;
  }

  async getAllForIndexing(): Promise<EntryIndexRecord[]> {
    const all = await this.database.entries.toArray();
    return all
      .filter((e) => e.deletedAt === null)
      .map((e) => ({
        id: e.id,
        roomId: e.roomId,
        type: e.type,
        content: e.content,
        tags: e.tags,
        createdAt: e.createdAt,
      }));
  }

  async create(input: CreateEntryInput): Promise<Entry> {
    const parsed = CreateEntryInputSchema.parse(input);
    const now = Date.now();
    const tags = parsed.tags ?? extractTags(parsed.content);

    const entry = EntrySchema.parse({
      id: generateId(),
      roomId: parsed.roomId,
      type: parsed.type,
      content: parsed.content,
      tags,
      codeMeta: parsed.codeMeta,
      linkMeta: parsed.linkMeta,
      checklistItems: parsed.checklistItems,
      attachmentIds: parsed.attachmentIds ?? [],
      isPinned: parsed.isPinned ?? false,
      isStarred: parsed.isStarred ?? false,
      replyToEntryId: parsed.replyToEntryId ?? null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    await this.database.entries.add(entry);
    return entry;
  }

  async update(id: string, patch: UpdateEntryInput): Promise<Entry> {
    const parsed = UpdateEntryInputSchema.parse(patch);
    const existing = await this.getById(id);
    if (!existing) throw new EntityNotFoundError('Entry', id);

    const nextContent = parsed.content ?? existing.content;
    const nextTags =
      parsed.tags ?? (parsed.content !== undefined ? extractTags(parsed.content) : existing.tags);

    const updated = EntrySchema.parse({
      ...existing,
      ...parsed,
      content: nextContent,
      tags: nextTags,
      updatedAt: Date.now(),
    });

    await this.database.entries.put(updated);
    return updated;
  }

  async softDelete(id: string): Promise<void> {
    const existing = await this.getById(id);
    if (!existing) return;
    const now = Date.now();
    await this.database.entries.put({ ...existing, deletedAt: now, updatedAt: now });
  }

  async bulkCreate(inputs: CreateEntryInput[]): Promise<Entry[]> {
    const now = Date.now();
    const entries = inputs.map((input, idx) => {
      const parsed = CreateEntryInputSchema.parse(input);
      return EntrySchema.parse({
        id: generateId(),
        roomId: parsed.roomId,
        type: parsed.type,
        content: parsed.content,
        tags: parsed.tags ?? extractTags(parsed.content),
        codeMeta: parsed.codeMeta,
        linkMeta: parsed.linkMeta,
        checklistItems: parsed.checklistItems,
        attachmentIds: parsed.attachmentIds ?? [],
        isPinned: parsed.isPinned ?? false,
        isStarred: parsed.isStarred ?? false,
        replyToEntryId: parsed.replyToEntryId ?? null,
        createdAt: now + idx,
        updatedAt: now + idx,
        deletedAt: null,
      });
    });

    await this.database.entries.bulkAdd(entries);
    return entries;
  }
}
