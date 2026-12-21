import { z } from 'zod';
import { SyncMetadataSchema } from './sync';

export const RoomDepthSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type RoomDepth = z.infer<typeof RoomDepthSchema>;

export const RoomSchema = SyncMetadataSchema.extend({
  parentId: z.string().min(1).nullable(),
  depth: RoomDepthSchema,
  path: z.string().min(1),
  name: z.string().trim().min(1, 'Room name is required').max(64, 'Room name max 64 chars'),
  icon: z.string().min(1).max(16).default('💬'),
  description: z.string().max(240).default(''),
  sortOrder: z.number().int().nonnegative().default(0),
  isPinned: z.boolean().default(false),
  isArchived: z.boolean().default(false),
  wallpaperColor: z.string().nullable().optional(),
  wallpaperImage: z.string().nullable().optional(),
});

export type Room = z.infer<typeof RoomSchema>;

export const CreateRoomInputSchema = z.object({
  parentId: z.string().min(1).nullable().default(null),
  name: z.string().trim().min(1, 'Room name is required').max(64),
  icon: z.string().min(1).max(16).optional(),
  description: z.string().max(240).optional(),
  isPinned: z.boolean().optional(),
});

export type CreateRoomInput = z.infer<typeof CreateRoomInputSchema>;

export const UpdateRoomInputSchema = z.object({
  name: z.string().trim().min(1).max(64).optional(),
  icon: z.string().min(1).max(16).optional(),
  description: z.string().max(240).optional(),
  sortOrder: z.number().int().nonnegative().optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  wallpaperColor: z.string().nullable().optional(),
  wallpaperImage: z.string().nullable().optional(),
});

export type UpdateRoomInput = z.infer<typeof UpdateRoomInputSchema>;
