import { beforeEach, describe, expect, it } from 'vitest';
import { VaultDatabase } from '@/data/idb/db';
import { IdbEntryRepository } from '@/data/idb/idbEntryRepo';
import { IdbRoomRepository } from '@/data/idb/idbRoomRepo';
import { MaxDepthExceededError } from '@/domain/errors';

describe('IdbRoomRepository & IdbEntryRepository', () => {
  let db: VaultDatabase;
  let rooms: IdbRoomRepository;
  let entries: IdbEntryRepository;

  beforeEach(async () => {
    db = new VaultDatabase(`TestVault_${Math.random().toString(36).slice(2)}`);
    rooms = new IdbRoomRepository(db);
    entries = new IdbEntryRepository(db);
  });

  it('enforces 3-level room nesting and supports descendants & soft-delete', async () => {
    const l1 = await rooms.create({ parentId: null, name: 'Projects' });
    const l2 = await rooms.create({ parentId: l1.id, name: 'AI' });
    const l3 = await rooms.create({ parentId: l2.id, name: 'Prompts' });

    expect(l1.depth).toBe(1);
    expect(l2.depth).toBe(2);
    expect(l3.depth).toBe(3);

    await expect(rooms.create({ parentId: l3.id, name: 'Too Deep' })).rejects.toThrow(
      MaxDepthExceededError,
    );

    const desc = await rooms.getDescendants(l1.id);
    expect(desc.map((r) => r.id)).toEqual(expect.arrayContaining([l2.id, l3.id]));

    await entries.create({ roomId: l1.id, type: 'text', content: 'Root note #alpha' });
    await entries.create({ roomId: l3.id, type: 'text', content: 'Leaf prompt #beta' });

    const unified = await entries.queryStream({
      roomIds: [l1.id, l2.id, l3.id],
      limit: 50,
    });
    expect(unified.items).toHaveLength(2);
    expect(unified.items[0]?.tags).toEqual(['alpha']);
    expect(unified.items[1]?.tags).toEqual(['beta']);

    await rooms.softDelete(l1.id);
    expect(await rooms.getAllActive()).toHaveLength(0);
    const afterDelete = await entries.queryStream({ roomIds: [l1.id, l3.id], limit: 50 });
    expect(afterDelete.items).toHaveLength(0);
  });
});
