import { create } from 'zustand';
import { getRepositories } from '@/data/repositories/container';
import type { CreateRoomInput, Room, UpdateRoomInput } from '@/domain/models/room';
import { buildRoomTree, type RoomTreeNode } from '@/domain/tree/roomTree';

interface RoomsState {
  rooms: Room[];
  roomsById: Map<string, Room>;
  tree: RoomTreeNode[];
  activeRoomId: string | null;
  includeDescendants: boolean;
  expandedIds: Set<string>;
  isLoading: boolean;
  error: string | null;

  loadRooms: () => Promise<void>;
  selectRoom: (roomId: string) => void;
  toggleExpand: (roomId: string) => void;
  setIncludeDescendants: (value: boolean) => void;
  createRoom: (input: CreateRoomInput) => Promise<Room>;
  updateRoom: (id: string, patch: UpdateRoomInput) => Promise<void>;
  deleteRoom: (id: string) => Promise<void>;
}

function deriveTreeState(rooms: Room[]) {
  const roomsById = new Map(rooms.map((r) => [r.id, r]));
  const tree = buildRoomTree(rooms);
  return { rooms, roomsById, tree };
}

export const useRoomsStore = create<RoomsState>((set, get) => ({
  rooms: [],
  roomsById: new Map(),
  tree: [],
  activeRoomId: null,
  includeDescendants: false,
  expandedIds: new Set(),
  isLoading: false,
  error: null,

  loadRooms: async () => {
    set({ isLoading: true, error: null });
    try {
      const repo = getRepositories().rooms;
      let rooms = await repo.getAllActive();

      // Seed a default Inbox room on first launch
      if (rooms.length === 0) {
        const inbox = await repo.create({
          parentId: null,
          name: 'Quick Notes',
          icon: '📥',
          description: 'Default self-chat inbox for fast capture',
          isPinned: true,
        });
        rooms = [inbox];
      }

      const currentActive = get().activeRoomId;
      const nextActive =
        currentActive && rooms.some((r) => r.id === currentActive)
          ? currentActive
          : (rooms[0]?.id ?? null);

      const parentIds = new Set(
        rooms.map((r) => r.parentId).filter((id): id is string => Boolean(id)),
      );

      set({
        ...deriveTreeState(rooms),
        activeRoomId: nextActive,
        expandedIds: parentIds,
        isLoading: false,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load rooms',
      });
    }
  },

  selectRoom: (roomId) => {
    set({ activeRoomId: roomId, error: null });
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

  deleteRoom: async (id) => {
    const deletedIds = new Set(await getRepositories().rooms.softDelete(id));
    const nextRooms = get().rooms.filter((r) => !deletedIds.has(r.id));
    const activeRoomId = get().activeRoomId;
    const nextActive =
      activeRoomId && !deletedIds.has(activeRoomId) ? activeRoomId : (nextRooms[0]?.id ?? null);

    set({
      ...deriveTreeState(nextRooms),
      activeRoomId: nextActive,
    });
  },
}));
