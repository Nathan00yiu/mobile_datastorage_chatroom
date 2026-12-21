import { beforeEach, describe, expect, it } from 'vitest';
import { exportVaultJson, importVaultJson } from '@/data/export/vaultBackup';
import { db } from '@/data/idb/db';
import { IdbEntryRepository } from '@/data/idb/idbEntryRepo';
import { IdbRoomRepository } from '@/data/idb/idbRoomRepo';

describe('vaultBackup export & import', () => {
  beforeEach(async () => {
    await db.rooms.clear();
    await db.entries.clear();
    await db.themes.clear();
  });

  it('exports and re-imports rooms and entries losslessly', async () => {
    const rooms = new IdbRoomRepository(db);
    const entries = new IdbEntryRepository(db);

    const r1 = await rooms.create({ parentId: null, name: 'Projects', icon: '🚀' });
    await entries.create({ roomId: r1.id, type: 'text', content: 'Backup test #v1' });

    const blob = await exportVaultJson();
    const jsonText = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });

    await db.rooms.clear();
    await db.entries.clear();

    const result = await importVaultJson(jsonText, 'replace');
    expect(result.roomsImported).toBe(1);
    expect(result.entriesImported).toBe(1);

    const restoredRooms = await rooms.getAllActive();
    expect(restoredRooms[0]?.name).toBe('Projects');
    expect(restoredRooms[0]?.icon).toBe('🚀');
  });
});
