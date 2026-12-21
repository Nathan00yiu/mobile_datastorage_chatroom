import { z } from 'zod';

export const SyncMetadataSchema = z.object({
  id: z.string().min(1),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  deletedAt: z.number().int().nonnegative().nullable(),
});

export type SyncMetadata = z.infer<typeof SyncMetadataSchema>;
