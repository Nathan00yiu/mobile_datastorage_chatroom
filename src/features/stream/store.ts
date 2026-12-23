import { create } from 'zustand';
import { getRepositories } from '@/data/repositories/container';
import type { StreamFilter } from '@/data/repositories/types';
import {
  extractTags,
  type CreateEntryInput,
  type Entry,
  type UpdateEntryInput,
} from '@/domain/models/entry';
import { useSearchStore } from '@/features/search/store';
import { generateId } from '@/utils/id';

export type OptimisticStatus = 'saved' | 'pending' | 'failed';

export interface StreamEntry extends Entry {
  optimisticStatus?: OptimisticStatus;
}

interface StreamState {
  entries: StreamEntry[];
  hasMore: boolean;
  isLoading: boolean;
  filter: StreamFilter;
  editingEntryId: string | null;
  error: string | null;

  loadStream: (roomIds: string[], filter?: StreamFilter) => Promise<void>;
  loadOlder: (roomIds: string[]) => Promise<void>;
  setFilter: (filter: StreamFilter, roomIds: string[]) => Promise<void>;
  setEditingEntryId: (id: string | null) => void;
  sendEntry: (input: CreateEntryInput) => Promise<void>;
  updateEntry: (id: string, patch: UpdateEntryInput) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  clearError: () => void;
}

const PAGE_SIZE = 50;
let streamRequestId = 0;

function matchesFilter(entry: StreamEntry, filter: StreamFilter): boolean {
  if (filter === 'code') return entry.type === 'code';
  if (filter === 'media') return entry.type === 'media';
  if (filter === 'starred') return entry.isStarred;
  return true;
}

function mergeStreamResults(
  items: Entry[],
  startingEntries: StreamEntry[],
  currentEntries: StreamEntry[],
  roomIds: string[],
  filter: StreamFilter,
): StreamEntry[] {
  const roomIdSet = new Set(roomIds);
  const startingById = new Map(startingEntries.map((entry) => [entry.id, entry]));
  const currentById = new Map(currentEntries.map((entry) => [entry.id, entry]));
  const merged = new Map<string, StreamEntry>(items.map((entry) => [entry.id, entry]));

  for (const entry of currentEntries) {
    if (startingById.get(entry.id) === entry || !roomIdSet.has(entry.roomId)) continue;
    if (matchesFilter(entry, filter)) merged.set(entry.id, entry);
    else merged.delete(entry.id);
  }

  for (const entry of startingEntries) {
    if (!currentById.has(entry.id)) merged.delete(entry.id);
  }

  return [...merged.values()].sort((a, b) => a.createdAt - b.createdAt);
}

export const useStreamStore = create<StreamState>((set, get) => ({
  entries: [],
  hasMore: false,
  isLoading: false,
  filter: 'all',
  editingEntryId: null,
  error: null,

  loadStream: async (roomIds, filter) => {
    const requestId = ++streamRequestId;
    const activeFilter = filter ?? get().filter;
    if (roomIds.length === 0) {
      set({ entries: [], hasMore: false, isLoading: false });
      return;
    }

    const startingEntries = get().entries;
    set({ isLoading: true, error: null });
    try {
      const res = await getRepositories().entries.queryStream({
        roomIds,
        limit: PAGE_SIZE,
        filter: activeFilter,
      });
      if (requestId !== streamRequestId) return;

      set({
        entries: mergeStreamResults(
          res.items,
          startingEntries,
          get().entries,
          roomIds,
          activeFilter,
        ),
        hasMore: res.hasMore,
        isLoading: false,
      });
    } catch (err) {
      if (requestId !== streamRequestId) return;
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load messages',
      });
    }
  },

  loadOlder: async (roomIds) => {
    const { entries, hasMore, isLoading, filter } = get();
    if (!hasMore || isLoading || entries.length === 0) return;

    const oldest = entries[0];
    if (!oldest) return;

    const requestId = streamRequestId;
    set({ isLoading: true });
    try {
      const res = await getRepositories().entries.queryStream({
        roomIds,
        beforeCreatedAt: oldest.createdAt,
        limit: PAGE_SIZE,
        filter,
      });
      if (requestId !== streamRequestId) return;

      const currentEntries = get().entries;
      const currentIds = new Set(currentEntries.map((entry) => entry.id));
      const merged = new Map<string, StreamEntry>(
        [...res.items, ...currentEntries].map((entry) => [entry.id, entry]),
      );
      for (const entry of entries) {
        if (!currentIds.has(entry.id)) merged.delete(entry.id);
      }
      set({
        entries: [...merged.values()].sort((a, b) => a.createdAt - b.createdAt),
        hasMore: res.hasMore,
        isLoading: false,
      });
    } catch (err) {
      if (requestId !== streamRequestId) return;
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load older messages',
      });
    }
  },

  setFilter: async (filter, roomIds) => {
    set({ filter });
    await get().loadStream(roomIds, filter);
  },

  setEditingEntryId: (id) => set({ editingEntryId: id }),

  sendEntry: async (input) => {
    const tempId = `temp_${generateId()}`;
    const now = Date.now();
    const optimisticEntry: StreamEntry = {
      id: tempId,
      roomId: input.roomId,
      type: input.type ?? 'text',
      content: input.content,
      tags: input.tags ?? extractTags(input.content),
      codeMeta: input.codeMeta,
      linkMeta: input.linkMeta,
      checklistItems: input.checklistItems,
      attachmentIds: input.attachmentIds ?? [],
      isPinned: input.isPinned ?? false,
      isStarred: input.isStarred ?? false,
      replyToEntryId: input.replyToEntryId ?? null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      optimisticStatus: 'pending',
    };

    // Optimistic insert
    set({ entries: [...get().entries, optimisticEntry], error: null });

    try {
      const saved = await getRepositories().entries.create(input);
      useSearchStore.getState().upsertRecord({
        id: saved.id,
        roomId: saved.roomId,
        type: saved.type,
        content: saved.content,
        tags: saved.tags,
        createdAt: saved.createdAt,
      });
      set({
        entries: get().entries.map((e) =>
          e.id === tempId ? { ...saved, optimisticStatus: 'saved' } : e,
        ),
      });
    } catch (err) {
      // Rollback / mark failed
      set({
        entries: get().entries.map((e) =>
          e.id === tempId ? { ...e, optimisticStatus: 'failed' } : e,
        ),
        error: err instanceof Error ? err.message : 'Failed to save message to IndexedDB',
      });
    }
  },

  updateEntry: async (id, patch) => {
    const prev = get().entries;
    set({
      entries: prev.map((e) =>
        e.id === id
          ? {
              ...e,
              ...patch,
              tags:
                patch.tags ??
                (patch.content !== undefined ? extractTags(patch.content) : e.tags),
              updatedAt: Date.now(),
              optimisticStatus: 'pending',
            }
          : e,
      ),
      editingEntryId: null,
      error: null,
    });

    try {
      const saved = await getRepositories().entries.update(id, patch);
      useSearchStore.getState().upsertRecord({
        id: saved.id,
        roomId: saved.roomId,
        type: saved.type,
        content: saved.content,
        tags: saved.tags,
        createdAt: saved.createdAt,
      });
      set({
        entries: get().entries.map((e) =>
          e.id === id ? { ...saved, optimisticStatus: 'saved' } : e,
        ),
      });
    } catch (err) {
      set({
        entries: prev,
        error: err instanceof Error ? err.message : 'Failed to update entry',
      });
    }
  },

  deleteEntry: async (id) => {
    const prev = get().entries;
    set({ entries: prev.filter((e) => e.id !== id), error: null });

    try {
      await getRepositories().entries.softDelete(id);
      useSearchStore.getState().removeRecord(id);
    } catch (err) {
      set({
        entries: prev,
        error: err instanceof Error ? err.message : 'Failed to delete entry',
      });
    }
  },

  clearError: () => set({ error: null }),
}));
