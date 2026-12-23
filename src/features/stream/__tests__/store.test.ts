import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Entry } from '@/domain/models/entry';

const repositories = vi.hoisted(() => ({
  queryStream: vi.fn(),
  createEntry: vi.fn(),
}));

vi.mock('@/data/repositories/container', () => ({
  getRepositories: () => ({
    entries: {
      queryStream: repositories.queryStream,
      create: repositories.createEntry,
    },
  }),
}));

import { useStreamStore } from '@/features/stream/store';

interface QueryResult {
  items: Entry[];
  hasMore: boolean;
}

function makeEntry(id: string, roomId: string, content: string): Entry {
  const now = Date.now();
  return {
    id,
    roomId,
    type: 'text',
    content,
    tags: [],
    attachmentIds: [],
    isPinned: false,
    isStarred: false,
    replyToEntryId: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

describe('stream store query races', () => {
  beforeEach(() => {
    repositories.queryStream.mockReset();
    repositories.createEntry.mockReset();
    useStreamStore.setState({
      entries: [],
      hasMore: false,
      isLoading: false,
      filter: 'all',
      editingEntryId: null,
      error: null,
    });
  });

  it('ignores a room query that resolves after a newer room query', async () => {
    const pending = new Map<string, (result: QueryResult) => void>();
    repositories.queryStream.mockImplementation(
      (options: { roomIds: string[] }) =>
        new Promise<QueryResult>((resolve) => pending.set(options.roomIds[0]!, resolve)),
    );

    const oldRequest = useStreamStore.getState().loadStream(['old-room']);
    const currentRequest = useStreamStore.getState().loadStream(['current-room']);

    pending.get('current-room')!({
      items: [makeEntry('current-entry', 'current-room', 'Current room note')],
      hasMore: false,
    });
    await currentRequest;

    pending.get('old-room')!({
      items: [makeEntry('old-entry', 'old-room', 'Stale room note')],
      hasMore: false,
    });
    await oldRequest;

    expect(useStreamStore.getState().entries.map((entry) => entry.roomId)).toEqual(['current-room']);
  });

  it('keeps a note sent while the room query is still loading', async () => {
    let resolveQuery: ((result: QueryResult) => void) | undefined;
    repositories.queryStream.mockImplementation(
      () =>
        new Promise<QueryResult>((resolve) => {
          resolveQuery = resolve;
        }),
    );
    repositories.createEntry.mockImplementation(async () =>
      makeEntry('saved-entry', 'current-room', 'Sent while loading'),
    );

    const loading = useStreamStore.getState().loadStream(['current-room']);
    await useStreamStore.getState().sendEntry({
      roomId: 'current-room',
      type: 'text',
      content: 'Sent while loading',
    });
    resolveQuery!({ items: [], hasMore: false });
    await loading;

    expect(useStreamStore.getState().entries.map((entry) => entry.content)).toEqual([
      'Sent while loading',
    ]);
  });
});
