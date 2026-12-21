import { EntityNotFoundError } from '@/domain/errors';
import {
  CreateRoomInputSchema,
  RoomSchema,
  UpdateRoomInputSchema,
  type CreateRoomInput,
  type Room,
  type UpdateRoomInput,
} from '@/domain/models/room';
import { assertCanCreateChild, assertCanMoveRoom } from '@/domain/tree/depthGuard';
import { buildRoomPath, depthFromPath } from '@/domain/tree/materializedPath';
import { generateId } from '@/utils/id';
import type { RoomRepository } from '../repositories/types';
import { db, type VaultDatabase } from './db';

export class IdbRoomRepository implements RoomRepository {
  private readonly database: VaultDatabase;

  constructor(database: VaultDatabase = db) {
    this.database = database;
  }

  async getAllActive(): Promise<Room[]> {
    const all = await this.database.rooms.toArray();
    return all.filter((r) => r.deletedAt === null);
  }

  async getById(id: string): Promise<Room | null> {
    const room = await this.database.rooms.get(id);
    if (!room || room.deletedAt !== null) return null;
    return room;
  }

  async getDescendants(roomId: string): Promise<Room[]> {
    const root = await this.getById(roomId);
    if (!root) return [];
    const prefix = `${root.path}/`;
    const candidates = await this.database.rooms.where('path').startsWith(prefix).toArray();
    return candidates.filter((r) => r.deletedAt === null);
  }

  async create(input: CreateRoomInput): Promise<Room> {
    const parsed = CreateRoomInputSchema.parse(input);
    const parent = parsed.parentId ? await this.getById(parsed.parentId) : null;
    if (parsed.parentId && !parent) {
      throw new EntityNotFoundError('Parent room', parsed.parentId);
    }

    const depth = assertCanCreateChild(parent);
    const id = generateId();
    const now = Date.now();
    const path = buildRoomPath(id, parent?.path ?? null);

    const room = RoomSchema.parse({
      id,
      parentId: parent?.id ?? null,
      depth,
      path,
      name: parsed.name,
      icon: parsed.icon ?? '💬',
      description: parsed.description ?? '',
      sortOrder: 0,
      isPinned: parsed.isPinned ?? false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    await this.database.rooms.add(room);
    return room;
  }

  async update(id: string, patch: UpdateRoomInput): Promise<Room> {
    const parsed = UpdateRoomInputSchema.parse(patch);
    const existing = await this.getById(id);
    if (!existing) throw new EntityNotFoundError('Room', id);

    const updated: Room = RoomSchema.parse({
      ...existing,
      ...parsed,
      updatedAt: Date.now(),
    });

    await this.database.rooms.put(updated);
    return updated;
  }

  async move(id: string, newParentId: string | null): Promise<Room[]> {
    return this.database.transaction('rw', this.database.rooms, async () => {
      const allActive = await this.getAllActive();
      const movingRoom = allActive.find((r) => r.id === id);
      if (!movingRoom) throw new EntityNotFoundError('Room', id);

      const targetParent = newParentId ? allActive.find((r) => r.id === newParentId) ?? null : null;
      if (newParentId && !targetParent) {
        throw new EntityNotFoundError('Target parent room', newParentId);
      }

      assertCanMoveRoom(movingRoom, targetParent, allActive);

      const oldPath = movingRoom.path;
      const newPath = buildRoomPath(movingRoom.id, targetParent?.path ?? null);
      const now = Date.now();

      const descendants = allActive.filter((r) => r.path.startsWith(`${oldPath}/`));
      const updatedMoving: Room = {
        ...movingRoom,
        parentId: targetParent?.id ?? null,
        path: newPath,
        depth: depthFromPath(newPath),
        updatedAt: now,
      };

      const updatedDescendants: Room[] = descendants.map((d) => {
        const nextPath = newPath + d.path.slice(oldPath.length);
        return {
          ...d,
          path: nextPath,
          depth: depthFromPath(nextPath),
          updatedAt: now,
        };
      });

      const batch = [updatedMoving, ...updatedDescendants];
      await this.database.rooms.bulkPut(batch);
      return batch;
    });
  }

  async softDelete(id: string): Promise<string[]> {
    return this.database.transaction('rw', this.database.rooms, this.database.entries, async () => {
      const root = await this.getById(id);
      if (!root) return [];

      const descendants = await this.getDescendants(id);
      const targetRooms = [root, ...descendants];
      const targetIds = targetRooms.map((r) => r.id);
      const now = Date.now();

      await this.database.rooms.bulkPut(
        targetRooms.map((r) => ({ ...r, deletedAt: now, updatedAt: now })),
      );

      const entriesToDelete = await this.database.entries
        .where('roomId')
        .anyOf(targetIds)
        .filter((e) => e.deletedAt === null)
        .toArray();

      if (entriesToDelete.length > 0) {
        await this.database.entries.bulkPut(
          entriesToDelete.map((e) => ({ ...e, deletedAt: now, updatedAt: now })),
        );
      }

      return targetIds;
    });
  }
}
