import { z } from 'zod';
import { SyncMetadataSchema } from './sync';

export const AttachmentMetaSchema = SyncMetadataSchema.extend({
  sha256: z.string().min(1),
  filename: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().int().nonnegative(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  hasThumbnail: z.boolean().default(false),
});

export type AttachmentMeta = z.infer<typeof AttachmentMetaSchema>;
