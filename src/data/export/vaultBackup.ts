import { zipSync, strToU8 } from 'fflate';
import { z } from 'zod';
import { db } from '@/data/idb/db';
import { EntrySchema, type Entry } from '@/domain/models/entry';
import { RoomSchema, type Room } from '@/domain/models/room';
import { ThemeConfigSchema, type ThemeConfig } from '@/domain/models/theme';

export const VaultBackupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.number().int().nonnegative(),
  rooms: z.array(RoomSchema),
  entries: z.array(EntrySchema),
  themes: z.array(ThemeConfigSchema).optional().default([]),
});

export type VaultBackup = z.infer<typeof VaultBackupSchema>;

export async function exportVaultJson(): Promise<Blob> {
  const [rooms, entries, themes] = await Promise.all([
    db.rooms.toArray(),
    db.entries.toArray(),
    db.themes.toArray(),
  ]);

  const payload: VaultBackup = {
    version: 1,
    exportedAt: Date.now(),
    rooms,
    entries,
    themes,
  };

  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

export async function importVaultJson(
  jsonText: string,
  mode: 'merge' | 'replace',
): Promise<{ roomsImported: number; entriesImported: number }> {
  const parsed = VaultBackupSchema.parse(JSON.parse(jsonText));

  await db.transaction('rw', db.rooms, db.entries, db.themes, async () => {
    if (mode === 'replace') {
      await Promise.all([db.rooms.clear(), db.entries.clear(), db.themes.clear()]);
    }

    if (parsed.rooms.length > 0) {
      await db.rooms.bulkPut(parsed.rooms as Room[]);
    }
    if (parsed.entries.length > 0) {
      await db.entries.bulkPut(parsed.entries as Entry[]);
    }
    if (parsed.themes.length > 0) {
      await db.themes.bulkPut(parsed.themes as ThemeConfig[]);
    }
  });

  return {
    roomsImported: parsed.rooms.length,
    entriesImported: parsed.entries.length,
  };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[<>:"/\\|?*]+/g, '_').trim() || 'untitled';
}

export async function exportVaultMarkdownZip(): Promise<Blob> {
  const [rooms, entries, blobs] = await Promise.all([
    db.rooms.filter((r) => r.deletedAt === null).toArray(),
    db.entries.filter((e) => e.deletedAt === null).toArray(),
    db.blobs.filter((b) => b.meta.deletedAt === null).toArray(),
  ]);

  const roomsById = new Map(rooms.map((r) => [r.id, r]));
  const blobsById = new Map(blobs.map((b) => [b.id, b]));
  const entriesByRoom = new Map<string, Entry[]>();

  for (const entry of entries) {
    const list = entriesByRoom.get(entry.roomId) ?? [];
    list.push(entry);
    entriesByRoom.set(entry.roomId, list);
  }

  const zipFiles: Record<string, Uint8Array> = {};

  for (const room of rooms) {
    const segments: string[] = [];
    let cur: Room | undefined = room;
    while (cur) {
      segments.unshift(sanitizeFilename(cur.name));
      cur = cur.parentId ? roomsById.get(cur.parentId) : undefined;
    }

    const roomEntries = (entriesByRoom.get(room.id) ?? []).sort(
      (a, b) => a.createdAt - b.createdAt,
    );
    const lines: string[] = [`# ${room.icon} ${room.name}`, ''];
    if (room.description) {
      lines.push(`> ${room.description}`, '');
    }

    for (const entry of roomEntries) {
      const ts = new Date(entry.createdAt).toISOString();
      lines.push(`### ${ts}${entry.isPinned ? ' 📌' : ''}${entry.isStarred ? ' ⭐' : ''}`);
      if (entry.type === 'code') {
        lines.push(`\`\`\`${entry.codeMeta?.language ?? ''}`);
        lines.push(entry.content);
        lines.push('```');
      } else if (entry.type === 'checklist' && entry.checklistItems) {
        for (const item of entry.checklistItems) {
          lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
        }
      } else {
        lines.push(entry.content);
      }
      for (const attId of entry.attachmentIds) {
        const stored = blobsById.get(attId);
        if (stored) {
          const attPath = `attachments/${stored.id}_${sanitizeFilename(stored.meta.filename)}`;
          lines.push(`- Attachment: [${stored.meta.filename}](${attPath})`);
        }
      }
      lines.push('');
    }

    const mdPath = `${segments.join('/')}.md`;
    zipFiles[mdPath] = strToU8(lines.join('\n'));
  }

  for (const stored of blobs) {
    const attPath = `attachments/${stored.id}_${sanitizeFilename(stored.meta.filename)}`;
    const buf = await stored.data.arrayBuffer();
    zipFiles[attPath] = new Uint8Array(buf);
  }

  const zipped = zipSync(zipFiles, { level: 6 });
  return new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
}
