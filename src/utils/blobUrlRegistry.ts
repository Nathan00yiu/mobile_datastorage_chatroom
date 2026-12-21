import { getRepositories } from '@/data/repositories/container';

interface CacheEntry {
  url: string;
  refs: number;
  revokeTimer: ReturnType<typeof setTimeout> | null;
}

const GRACE_PERIOD_MS = 5000;

/**
 * Ref-counted ObjectURL registry for virtualized media streams.
 * Prevents memory leaks when <img> elements mount/unmount rapidly during scroll.
 */
class BlobUrlRegistry {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly pendingLoads = new Map<string, Promise<string | null>>();

  async acquire(blobId: string, preferThumbnail = false): Promise<string | null> {
    const key = preferThumbnail ? `${blobId}:thumb` : blobId;
    const existing = this.cache.get(key);
    if (existing) {
      if (existing.revokeTimer) {
        clearTimeout(existing.revokeTimer);
        existing.revokeTimer = null;
      }
      existing.refs += 1;
      return existing.url;
    }

    let loadPromise = this.pendingLoads.get(key);
    if (!loadPromise) {
      loadPromise = (async () => {
        const stored = await getRepositories().blobs.getBlob(blobId);
        const blob = preferThumbnail ? (stored?.thumbnail ?? stored?.data) : stored?.data;
        if (!blob) return null;
        const url = URL.createObjectURL(blob);
        this.cache.set(key, { url, refs: 0, revokeTimer: null });
        return url;
      })();
      this.pendingLoads.set(key, loadPromise);
    }

    try {
      const url = await loadPromise;
      if (!url) return null;
      const entry = this.cache.get(key);
      if (entry) {
        if (entry.revokeTimer) {
          clearTimeout(entry.revokeTimer);
          entry.revokeTimer = null;
        }
        entry.refs += 1;
      }
      return url;
    } finally {
      this.pendingLoads.delete(key);
    }
  }

  release(blobId: string, preferThumbnail = false): void {
    const key = preferThumbnail ? `${blobId}:thumb` : blobId;
    const entry = this.cache.get(key);
    if (!entry) return;

    entry.refs = Math.max(0, entry.refs - 1);
    if (entry.refs === 0 && !entry.revokeTimer) {
      entry.revokeTimer = setTimeout(() => {
        const current = this.cache.get(key);
        if (current && current.refs === 0) {
          URL.revokeObjectURL(current.url);
          this.cache.delete(key);
        }
      }, GRACE_PERIOD_MS);
    }
  }

  clearAll(): void {
    for (const entry of this.cache.values()) {
      if (entry.revokeTimer) clearTimeout(entry.revokeTimer);
      URL.revokeObjectURL(entry.url);
    }
    this.cache.clear();
  }
}

export const blobUrlRegistry = new BlobUrlRegistry();
