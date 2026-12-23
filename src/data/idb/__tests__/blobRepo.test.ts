import { beforeEach, describe, expect, it } from 'vitest';
import { VaultDatabase } from '@/data/idb/db';
import { IdbBlobRepository } from '@/data/idb/idbBlobRepo';

describe('IdbBlobRepository', () => {
  let db: VaultDatabase;
  let blobs: IdbBlobRepository;

  beforeEach(() => {
    db = new VaultDatabase(`TestBlobVault_${Math.random().toString(36).slice(2)}`);
    blobs = new IdbBlobRepository(db);
  });

  it('saves, retrieves, and deletes uploaded files in IndexedDB', async () => {
    const file = new File(['hello world'], 'notes.txt', { type: 'text/plain' });
    const meta = await blobs.saveFile(file);

    expect(meta.filename).toBe('notes.txt');
    expect(meta.mimeType).toBe('text/plain');
    expect(meta.size).toBe(11);

    const loaded = await blobs.getBlob(meta.id);
    expect(loaded).not.toBeNull();
    expect(loaded?.meta.id).toBe(meta.id);

    await blobs.deleteBlob(meta.id);
    expect(await blobs.getBlob(meta.id)).toBeNull();
  });

  it('purges only unreferenced orphaned blobs and handles empty/special file metadata', async () => {
    const kept = await blobs.saveFile(new File(['keep'], 'report <final>.pdf', { type: 'application/pdf' }));
    const orphan = await blobs.saveFile(new File([], '', { type: '' }));

    expect(orphan.filename).toBe('attachment');
    expect(orphan.mimeType).toBe('application/octet-stream');
    expect(orphan.size).toBe(0);

    const purgedCount = await blobs.purgeOrphaned(new Set([kept.id]));
    expect(purgedCount).toBe(1);
    expect(await blobs.getBlob(kept.id)).not.toBeNull();
    expect(await blobs.getBlob(orphan.id)).toBeNull();
    expect(await blobs.getBlob('nonexistent-id')).toBeNull();
  });
});
