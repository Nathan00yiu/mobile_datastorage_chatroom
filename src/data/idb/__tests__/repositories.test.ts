import { beforeEach, describe, expect, it } from 'vitest';
import { VaultDatabase } from '@/data/idb/db';
import { IdbEntryRepository } from '@/data/idb/idbEntryRepo';
import { IdbRoomRepository } from '@/data/idb/idbRoomRepo';
import { EntityNotFoundError, MaxDepthExceededError } from '@/domain/errors';

describe('IdbRoomRepository & IdbEntryRepository', () => {
  let db: VaultDatabase;
  let rooms: IdbRoomRepository;
  let entries: IdbEntryRepository;

  beforeEach(() => {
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
    expect(unified.items.flatMap((i) => i.tags)).toEqual(
      expect.arrayContaining(['alpha', 'beta']),
    );

    const counts = await entries.getCountsByRoom();
    expect(counts[l1.id]).toBe(1);
    expect(counts[l3.id]).toBe(1);

    // Move l2 (and its child l3) to top-level (depth 1 -> l3 becomes depth 2)
    const moved = await rooms.move(l2.id, null);
    expect(moved.find((r) => r.id === l2.id)?.depth).toBe(1);
    expect(moved.find((r) => r.id === l3.id)?.depth).toBe(2);

    await rooms.softDelete(l1.id);
    expect(await rooms.getAllActive()).toHaveLength(2); // l2 & l3 remain active at root
    const afterDelete = await entries.queryStream({ roomIds: [l1.id], limit: 50 });
    expect(afterDelete.items).toHaveLength(0);
  });

  it('supports entry save, update, tag re-extraction, softDelete, and all stream filters', async () => {
    const room = await rooms.create({ parentId: null, name: 'Inbox' });

    const textEntry = await entries.create({
      roomId: room.id,
      type: 'text',
      content: 'Plain note #initial',
      isPinned: true,
    });
    const codeEntry = await entries.create({
      roomId: room.id,
      type: 'code',
      content: 'const x = 42;',
      codeMeta: { language: 'typescript' },
      isStarred: true,
    });
    await entries.create({
      roomId: room.id,
      type: 'link',
      content: 'https://example.com',
      linkMeta: { url: 'https://example.com', domain: 'example.com' },
    });
    await entries.create({
      roomId: room.id,
      type: 'media',
      content: 'photo.png',
      attachmentIds: ['att-1'],
    });
    await entries.create({
      roomId: room.id,
      type: 'checklist',
      content: 'Task 1',
      checklistItems: [{ id: 'c1', text: 'Task 1', done: false }],
    });

    expect((await entries.queryStream({ roomIds: [room.id], limit: 50, filter: 'all' })).items).toHaveLength(5);
    expect((await entries.queryStream({ roomIds: [room.id], limit: 50, filter: 'code' })).items.map((e) => e.id)).toEqual([codeEntry.id]);
    expect((await entries.queryStream({ roomIds: [room.id], limit: 50, filter: 'media' })).items).toHaveLength(1);
    expect((await entries.queryStream({ roomIds: [room.id], limit: 50, filter: 'links' })).items).toHaveLength(1);
    expect((await entries.queryStream({ roomIds: [room.id], limit: 50, filter: 'checklist' })).items).toHaveLength(1);
    expect((await entries.queryStream({ roomIds: [room.id], limit: 50, filter: 'starred' })).items.map((e) => e.id)).toEqual([codeEntry.id]);
    expect((await entries.queryStream({ roomIds: [room.id], limit: 50, filter: 'pinned' })).items.map((e) => e.id)).toEqual([textEntry.id]);

    const updated = await entries.update(textEntry.id, { content: 'Edited note #revised' });
    expect(updated.content).toBe('Edited note #revised');
    expect(updated.tags).toEqual(['revised']);

    await entries.softDelete(codeEntry.id);
    expect(await entries.getById(codeEntry.id)).toBeNull();
    expect((await entries.getAllForIndexing()).some((r) => r.id === codeEntry.id)).toBe(false);
  });

  it('handles edge cases: empty queries, missing IDs, special characters, and large paginated streams', async () => {
    expect(await entries.queryStream({ roomIds: [], limit: 50 })).toEqual({
      items: [],
      hasMore: false,
    });
    await expect(rooms.update('missing-room', { name: 'Nope' })).rejects.toThrow(EntityNotFoundError);
    await expect(entries.update('missing-entry', { content: 'Nope' })).rejects.toThrow(EntityNotFoundError);
    await expect(rooms.create({ parentId: null, name: '   ' })).rejects.toThrow();

    const room = await rooms.create({
      parentId: null,
      name: 'Special <>&"\' 🚀',
    });

    const specialContent = '<img src=x onerror=alert(1)> "quotes" \'single\' \n line2 日本語';
    const largeContent = 'A'.repeat(60_000);
    const savedSpecial = await entries.create({ roomId: room.id, type: 'text', content: specialContent });
    const savedLarge = await entries.create({ roomId: room.id, type: 'text', content: largeContent });

    expect((await entries.getById(savedSpecial.id))?.content).toBe(specialContent);
    expect((await entries.getById(savedLarge.id))?.content).toHaveLength(60_000);

    // Bulk create 65 entries to verify chronological pagination + hasMore
    const bulkRoom = await rooms.create({ parentId: null, name: 'Bulk' });
    await entries.bulkCreate(
      Array.from({ length: 65 }, (_, i) => ({
        roomId: bulkRoom.id,
        type: 'text' as const,
        content: `Bulk entry ${i}`,
      })),
    );

    const page1 = await entries.queryStream({ roomIds: [bulkRoom.id], limit: 50 });
    expect(page1.items).toHaveLength(50);
    expect(page1.hasMore).toBe(true);
    expect(page1.items[0]?.content).toBe('Bulk entry 15');
    expect(page1.items.at(-1)?.content).toBe('Bulk entry 64');

    const page2 = await entries.queryStream({
      roomIds: [bulkRoom.id],
      beforeCreatedAt: page1.items[0]!.createdAt,
      limit: 50,
    });
    expect(page2.items).toHaveLength(15);
    expect(page2.hasMore).toBe(false);
    expect(page2.items[0]?.content).toBe('Bulk entry 0');

    const latest = await entries.getLatestByRoom();
    expect(latest[bulkRoom.id]?.content).toBe('Bulk entry 64');
  });
});
