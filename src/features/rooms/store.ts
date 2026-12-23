import { create } from 'zustand';
import { getRepositories } from '@/data/repositories/container';
import type { RoomLatestPreview } from '@/data/repositories/types';
import type { CreateRoomInput, Room, UpdateRoomInput } from '@/domain/models/room';
import { isDescendantPath } from '@/domain/tree/materializedPath';
import { buildRoomTree, type RoomTreeNode } from '@/domain/tree/roomTree';

interface RoomsState {
  rooms: Room[];
  roomsById: Map<string, Room>;
  tree: RoomTreeNode[];
  entryCounts: Record<string, number>;
  latestEntries: Record<string, RoomLatestPreview>;
  activeRoomId: string | null;
  includeDescendants: boolean;
  expandedIds: Set<string>;
  isLoading: boolean;
  error: string | null;

  loadRooms: () => Promise<void>;
  refreshEntryCounts: () => Promise<void>;
  adjustEntryCount: (roomId: string, delta: number) => void;
  selectRoom: (roomId: string) => void;
  toggleExpand: (roomId: string) => void;
  setIncludeDescendants: (value: boolean) => void;
  getActiveQueryRoomIds: () => string[];
  createRoom: (input: CreateRoomInput) => Promise<Room>;
  updateRoom: (id: string, patch: UpdateRoomInput) => Promise<void>;
  moveRoom: (id: string, newParentId: string | null) => Promise<void>;
  deleteRoom: (id: string) => Promise<void>;
}

function deriveTreeState(rooms: Room[]) {
  const roomsById = new Map(rooms.map((r) => [r.id, r]));
  const tree = buildRoomTree(rooms.filter((r) => !r.isArchived));
  return { rooms, roomsById, tree };
}

let loadRoomsPromise: Promise<void> | null = null;

export const useRoomsStore = create<RoomsState>((set, get) => ({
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

  loadRooms: async () => {
    if (loadRoomsPromise) return loadRoomsPromise;

    set({ isLoading: true, error: null });
    const request = (async () => {
      try {
        const { rooms: roomRepo, entries: entryRepo } = getRepositories();
        let rooms = await roomRepo.getAllActive();

        if (rooms.length === 0) {
          const inbox = await roomRepo.create({
            parentId: null,
            name: 'Quick Notes',
            icon: '📥',
            description: 'Default self-chat inbox for fast capture',
            isPinned: true,
          });
          rooms = [inbox];
        }

        const [entryCounts, latestEntries] = await Promise.all([
          entryRepo.getCountsByRoom(),
          entryRepo.getLatestByRoom(),
        ]);
        const currentActive = get().activeRoomId;
        const nextActive =
          currentActive && rooms.some((r) => r.id === currentActive)
            ? currentActive
            : (rooms.find((r) => !r.isArchived)?.id ?? rooms[0]?.id ?? null);

        set({
          ...deriveTreeState(rooms),
          entryCounts,
          latestEntries,
          activeRoomId: nextActive,
          isLoading: false,
        });
      } catch (err) {
        set({
          isLoading: false,
          error: err instanceof Error ? err.message : 'Failed to load rooms',
        });
      }
    })();
    loadRoomsPromise = request;
    try {
      await request;
    } finally {
      if (loadRoomsPromise === request) loadRoomsPromise = null;
    }
  },

  refreshEntryCounts: async () => {
    const entryRepo = getRepositories().entries;
    const [entryCounts, latestEntries] = await Promise.all([
      entryRepo.getCountsByRoom(),
      entryRepo.getLatestByRoom(),
    ]);
    set({ entryCounts, latestEntries });
  },

  adjustEntryCount: (roomId, delta) => {
    const prev = get().entryCounts;
    const nextCount = Math.max(0, (prev[roomId] ?? 0) + delta);
    set({ entryCounts: { ...prev, [roomId]: nextCount } });
  },

  selectRoom: (roomId) => {
    set({ activeRoomId: roomId, includeDescendants: false, error: null });
  },

  toggleExpand: (roomId) => {
    const next = new Set(get().expandedIds);
    if (next.has(roomId)) next.delete(roomId);
    else next.add(roomId);
    set({ expandedIds: next });
  },

  setIncludeDescendants: (value) => {
    set({ includeDescendants: value });
  },

  getActiveQueryRoomIds: () => {
    const { activeRoomId, roomsById, rooms, includeDescendants } = get();
    if (!activeRoomId) return [];
    const active = roomsById.get(activeRoomId);
    if (!active) return [];
    if (!includeDescendants || active.depth === 3) return [active.id];

    const descendantIds = rooms
      .filter((r) => isDescendantPath(r.path, active.path))
      .map((r) => r.id);
    return [active.id, ...descendantIds];
  },

  createRoom: async (input) => {
    const created = await getRepositories().rooms.create(input);
    const nextRooms = [...get().rooms, created];
    const nextExpanded = new Set(get().expandedIds);
    if (created.parentId) nextExpanded.add(created.parentId);

    set({
      ...deriveTreeState(nextRooms),
      activeRoomId: created.id,
      expandedIds: nextExpanded,
      error: null,
    });
    return created;
  },

  updateRoom: async (id, patch) => {
    const updated = await getRepositories().rooms.update(id, patch);
    const nextRooms = get().rooms.map((r) => (r.id === id ? updated : r));
    set({ ...deriveTreeState(nextRooms) });
  },

  moveRoom: async (id, newParentId) => {
    const updatedSubtree = await getRepositories().rooms.move(id, newParentId);
    const updatedMap = new Map(updatedSubtree.map((r) => [r.id, r]));
    const nextRooms = get().rooms.map((r) => updatedMap.get(r.id) ?? r);
    const nextExpanded = new Set(get().expandedIds);
    if (newParentId) nextExpanded.add(newParentId);

    set({
      ...deriveTreeState(nextRooms),
      expandedIds: nextExpanded,
      error: null,
    });
  },

  deleteRoom: async (id) => {
    const deletedIds = new Set(await getRepositories().rooms.softDelete(id));
    const nextRooms = get().rooms.filter((r) => !deletedIds.has(r.id));
    const activeRoomId = get().activeRoomId;
    const nextActive =
      activeRoomId && !deletedIds.has(activeRoomId)
        ? activeRoomId
        : (nextRooms.find((r) => !r.isArchived)?.id ?? nextRooms[0]?.id ?? null);

    set({
      ...deriveTreeState(nextRooms),
      activeRoomId: nextActive,
    });
  },
}));
