import { z } from 'zod';
import { SyncMetadataSchema } from './sync';

export const EntryTypeSchema = z.enum(['text', 'code', 'link', 'media', 'checklist']);
export type EntryType = z.infer<typeof EntryTypeSchema>;

export const CodeMetaSchema = z.object({
  language: z.string().min(1).default('plaintext'),
  filename: z.string().optional(),
});

export const LinkMetaSchema = z.object({
  url: z.string().url(),
  title: z.string().optional(),
  description: z.string().optional(),
  domain: z.string().optional(),
});

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string(),
  done: z.boolean(),
});

export const EntrySchema = SyncMetadataSchema.extend({
  roomId: z.string().min(1),
  type: EntryTypeSchema,
  content: z.string(),
  tags: z.array(z.string()).default([]),
  codeMeta: CodeMetaSchema.optional(),
  linkMeta: LinkMetaSchema.optional(),
  checklistItems: z.array(ChecklistItemSchema).optional(),
  attachmentIds: z.array(z.string()).default([]),
  isPinned: z.boolean().default(false),
  isStarred: z.boolean().default(false),
  replyToEntryId: z.string().min(1).nullable().optional(),
});

export type Entry = z.infer<typeof EntrySchema>;

export const CreateEntryInputSchema = z.object({
  roomId: z.string().min(1),
  type: EntryTypeSchema.default('text'),
  content: z.string().min(1, 'Entry content cannot be empty'),
  tags: z.array(z.string()).optional(),
  codeMeta: CodeMetaSchema.optional(),
  linkMeta: LinkMetaSchema.optional(),
  checklistItems: z.array(ChecklistItemSchema).optional(),
  attachmentIds: z.array(z.string()).optional(),
  isPinned: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  replyToEntryId: z.string().min(1).nullable().optional(),
});

export type CreateEntryInput = z.infer<typeof CreateEntryInputSchema>;

export const UpdateEntryInputSchema = z.object({
  content: z.string().min(1).optional(),
  tags: z.array(z.string()).optional(),
  codeMeta: CodeMetaSchema.optional(),
  linkMeta: LinkMetaSchema.optional(),
  checklistItems: z.array(ChecklistItemSchema).optional(),
  isPinned: z.boolean().optional(),
  isStarred: z.boolean().optional(),
});

export type UpdateEntryInput = z.infer<typeof UpdateEntryInputSchema>;

/** Extracts unique lowercase #hashtags from entry content. */
export function extractTags(content: string): string[] {
  const matches = content.match(/(?:^|\s)#([a-zA-Z0-9_-]{1,32})/g);
  if (!matches) return [];
  const unique = new Set(matches.map((m) => m.trim().slice(1).toLowerCase()));
  return Array.from(unique);
}
