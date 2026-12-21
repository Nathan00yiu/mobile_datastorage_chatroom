/// <reference lib="webworker" />
import MiniSearch from 'minisearch';
import type { EntryIndexRecord } from '@/data/repositories/types';

export type SearchWorkerRequest =
  | { type: 'HYDRATE'; records: EntryIndexRecord[] }
  | { type: 'UPSERT'; record: EntryIndexRecord }
  | { type: 'DELETE'; id: string }
  | { type: 'SEARCH'; requestId: string; query: string; roomIds?: string[] };

export interface SearchHit {
  id: string;
  roomId: string;
  type: string;
  content: string;
  tags: string[];
  createdAt: number;
  score: number;
}

export type SearchWorkerResponse =
  | { type: 'READY'; count: number }
  | { type: 'RESULTS'; requestId: string; hits: SearchHit[] };

const miniSearch = new MiniSearch<EntryIndexRecord & { tagsText: string }>({
  fields: ['content', 'tagsText'],
  storeFields: ['id', 'roomId', 'type', 'content', 'tags', 'createdAt'],
  searchOptions: {
    boost: { tagsText: 2 },
    prefix: true,
    fuzzy: 0.2,
  },
});

const recordsById = new Map<string, EntryIndexRecord & { tagsText: string }>();

function toDoc(r: EntryIndexRecord) {
  return { ...r, tagsText: r.tags.join(' ') };
}

self.onmessage = (event: MessageEvent<SearchWorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'HYDRATE') {
    miniSearch.removeAll();
    recordsById.clear();
    const docs = msg.records.map((r) => {
      const d = toDoc(r);
      recordsById.set(d.id, d);
      return d;
    });
    miniSearch.addAll(docs);
    self.postMessage({ type: 'READY', count: docs.length } satisfies SearchWorkerResponse);
    return;
  }

  if (msg.type === 'UPSERT') {
    const doc = toDoc(msg.record);
    if (recordsById.has(doc.id)) {
      miniSearch.discard(doc.id);
    }
    recordsById.set(doc.id, doc);
    miniSearch.add(doc);
    return;
  }

  if (msg.type === 'DELETE') {
    if (recordsById.has(msg.id)) {
      miniSearch.discard(msg.id);
      recordsById.delete(msg.id);
    }
    return;
  }

  if (msg.type === 'SEARCH') {
    const trimmed = msg.query.trim();
    if (!trimmed) {
      self.postMessage({
        type: 'RESULTS',
        requestId: msg.requestId,
        hits: [],
      } satisfies SearchWorkerResponse);
      return;
    }

    const allowedRooms = msg.roomIds ? new Set(msg.roomIds) : null;
    const raw = miniSearch.search(trimmed, {
      filter: allowedRooms ? (res) => allowedRooms.has(String(res.roomId)) : undefined,
    });

    const hits: SearchHit[] = raw.slice(0, 50).map((r) => ({
      id: String(r.id),
      roomId: String(r.roomId),
      type: String(r.type),
      content: String(r.content),
      tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
      createdAt: Number(r.createdAt),
      score: r.score,
    }));

    self.postMessage({
      type: 'RESULTS',
      requestId: msg.requestId,
      hits,
    } satisfies SearchWorkerResponse);
  }
};
