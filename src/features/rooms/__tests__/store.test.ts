import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Room } from '@/domain/models/room';

const repositories = vi.hoisted(() => ({
  getAllActive: vi.fn(),
  createRoom: vi.fn(),
  getCountsByRoom: vi.fn(),
  getLatestByRoom: vi.fn(),
}));

vi.mock('@/data/repositories/container', () => ({
  getRepositories: () => ({
    rooms: {
      getAllActive: repositories.getAllActive,
      create: repositories.createRoom,
    },
    entries: {
      getCountsByRoom: repositories.getCountsByRoom,
      getLatestByRoom: repositories.getLatestByRoom,
    },
  }),
}));

import { useRoomsStore } from '@/features/rooms/store';

function makeRoom(): Room {
  const now = Date.now();
  return {
    id: 'quick-notes',
    parentId: null,
    depth: 1,
    path: 'quick-notes',
    name: 'Quick Notes',
    icon: '📥',
    description: 'Default self-chat inbox for fast capture',
    sortOrder: 0,
    isPinned: true,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

describe('room store initialization', () => {
  beforeEach(() => {
    repositories.getAllActive.mockReset().mockResolvedValue([]);
    repositories.createRoom.mockReset().mockResolvedValue(makeRoom());
    repositories.getCountsByRoom.mockReset().mockResolvedValue({});
    repositories.getLatestByRoom.mockReset().mockResolvedValue({});
    useRoomsStore.setState({
      rooms: [],
      roomsById: new Map(),
      tree: [],
      entryCounts: {},
      latestEntries: {},
      activeRoomId: null,
      includeDescendants: false,
      expandedIds: new Set(),
      isLoading: false,
      error: null,
    });
  });

  it('creates the default room only once for overlapping initialization calls', async () => {
    await Promise.all([
      useRoomsStore.getState().loadRooms(),
      useRoomsStore.getState().loadRooms(),
    ]);

    expect(repositories.createRoom).toHaveBeenCalledTimes(1);
    expect(useRoomsStore.getState().rooms).toHaveLength(1);
  });
});
