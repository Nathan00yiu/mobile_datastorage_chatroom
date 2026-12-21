import { AttachmentMetaSchema, type AttachmentMeta } from '@/domain/models/attachment';
import { generateId } from '@/utils/id';
import type { BlobRepository, StoredBlob } from '../repositories/types';
import { db, type VaultDatabase } from './db';

async function computeSha256Hex(file: File): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof file.arrayBuffer === 'function') {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback when subtle crypto is unavailable in non-secure contexts
  }
  return `local_${file.size}_${file.lastModified}_${Math.random().toString(36).slice(2, 10)}`;
}

function readImageDimensions(file: File): Promise<{ width?: number; height?: number }> {
  if (!file.type.startsWith('image/') || typeof Image === 'undefined') {
    return Promise.resolve({});
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth > 0 ? img.naturalWidth : undefined;
      const height = img.naturalHeight > 0 ? img.naturalHeight : undefined;
      URL.revokeObjectURL(url);
      resolve({ width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({});
    };
    img.src = url;
  });
}

export class IdbBlobRepository implements BlobRepository {
  private readonly database: VaultDatabase;

  constructor(database: VaultDatabase = db) {
    this.database = database;
  }

  async saveFile(file: File): Promise<AttachmentMeta> {
    const [sha256, dims] = await Promise.all([computeSha256Hex(file), readImageDimensions(file)]);
    const now = Date.now();
    const id = generateId();

    const meta = AttachmentMetaSchema.parse({
      id,
      sha256,
      filename: file.name || 'attachment',
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      width: dims.width,
      height: dims.height,
      hasThumbnail: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    await this.database.blobs.add({
      id,
      meta,
      data: file,
    });

    return meta;
  }

  async getBlob(id: string): Promise<StoredBlob | null> {
    const record = await this.database.blobs.get(id);
    if (!record || record.meta.deletedAt !== null) return null;
    return record;
  }

  async deleteBlob(id: string): Promise<void> {
    await this.database.blobs.delete(id);
  }

  async purgeOrphaned(referencedIds: Set<string>): Promise<number> {
    const allBlobs = await this.database.blobs.toArray();
    const orphanIds = allBlobs.filter((b) => !referencedIds.has(b.id)).map((b) => b.id);
    if (orphanIds.length > 0) {
      await this.database.blobs.bulkDelete(orphanIds);
    }
    return orphanIds.length;
  }
}
