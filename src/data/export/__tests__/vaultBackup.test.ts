import { strFromU8, unzipSync } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  exportVaultJson,
  exportVaultMarkdownZip,
  importVaultJson,
} from '@/data/export/vaultBackup';
import { db } from '@/data/idb/db';
import { IdbEntryRepository } from '@/data/idb/idbEntryRepo';
import { IdbRoomRepository } from '@/data/idb/idbRoomRepo';

async function blobToText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

async function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe('vaultBackup export & import', () => {
  beforeEach(async () => {
    await db.rooms.clear();
    await db.entries.clear();
    await db.blobs.clear();
    await db.themes.clear();
  });

  it('exports and re-imports rooms and entries losslessly in replace and merge modes', async () => {
    const rooms = new IdbRoomRepository(db);
    const entries = new IdbEntryRepository(db);

    const r1 = await rooms.create({ parentId: null, name: 'Projects', icon: '🚀' });
    await entries.create({ roomId: r1.id, type: 'text', content: 'Backup test #v1' });

    const blob = await exportVaultJson();
    const jsonText = await blobToText(blob);

    await db.rooms.clear();
    await db.entries.clear();

    const result = await importVaultJson(jsonText, 'replace');
    expect(result.roomsImported).toBe(1);
    expect(result.entriesImported).toBe(1);

    const r2 = await rooms.create({ parentId: null, name: 'Local Only', icon: '📝' });
    await importVaultJson(jsonText, 'merge');
    const mergedRooms = await rooms.getAllActive();
    expect(mergedRooms.map((r) => r.id)).toEqual(expect.arrayContaining([r1.id, r2.id]));
  });

  it('rejects malformed JSON and invalid backup schemas', async () => {
    await expect(importVaultJson('{not-json', 'merge')).rejects.toThrow();
    await expect(importVaultJson(JSON.stringify({ version: 2 }), 'merge')).rejects.toThrow();
  });

  it('exports nested rooms with special characters to a valid Markdown ZIP', async () => {
    const rooms = new IdbRoomRepository(db);
    const entries = new IdbEntryRepository(db);

    const parent = await rooms.create({ parentId: null, name: 'Work: 2026/Q1', icon: '💼' });
    const child = await rooms.create({ parentId: parent.id, name: 'Ideas <Draft>', icon: '💡' });
    await entries.create({
      roomId: child.id,
      type: 'code',
      content: 'const ok = true;',
      codeMeta: { language: 'typescript' },
    });
    await entries.create({
      roomId: child.id,
      type: 'checklist',
      content: 'Ship',
      checklistItems: [{ id: 'i1', text: 'Ship tests', done: true }],
    });

    const zipBlob = await exportVaultMarkdownZip();
    const unzipped = unzipSync(await blobToUint8Array(zipBlob));
    const mdPath = 'Work_ 2026_Q1/Ideas _Draft_.md';
    expect(unzipped[mdPath]).toBeDefined();

    const mdContent = strFromU8(unzipped[mdPath]!);
    expect(mdContent).toContain('# 💡 Ideas <Draft>');
    expect(mdContent).toContain('```typescript');
    expect(mdContent).toContain('- [x] Ship tests');
  });
});
