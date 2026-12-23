import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntryIndexRecord } from '@/data/repositories/types';
import type {
  SearchWorkerRequest,
  SearchWorkerResponse,
} from '@/workers/search.worker';

describe('search.worker MiniSearch indexing & filtering', () => {
  let received: SearchWorkerResponse[] = [];
  let postRequest: (msg: SearchWorkerRequest) => void;

  beforeEach(async () => {
    vi.resetModules();
    received = [];
    vi.stubGlobal('postMessage', (msg: SearchWorkerResponse) => {
      received.push(msg);
    });
    await import('@/workers/search.worker');
    postRequest = (msg) => {
      self.onmessage?.({ data: msg } as MessageEvent<SearchWorkerRequest>);
    };
  });

  it('hydrates records, searches by text and #tag boost, and scopes by roomIds', () => {
    const records: EntryIndexRecord[] = [
      {
        id: 'e1',
        roomId: 'room-a',
        type: 'text',
        content: 'Quarterly budget review notes',
        tags: ['finance'],
        createdAt: 1000,
      },
      {
        id: 'e2',
        roomId: 'room-b',
        type: 'code',
        content: 'const budget = calculate();',
        tags: ['code'],
        createdAt: 2000,
      },
      {
        id: 'e3',
        roomId: 'room-b',
        type: 'text',
        content: 'Grocery shopping list',
        tags: ['budget'],
        createdAt: 3000,
      },
    ];

    postRequest({ type: 'HYDRATE', records });
    expect(received.at(-1)).toEqual({ type: 'READY', count: 3 });

    // Entire vault search
    postRequest({ type: 'SEARCH', requestId: '1', query: 'budget' });
    const allRes = received.at(-1);
    expect(allRes?.type).toBe('RESULTS');
    if (allRes?.type === 'RESULTS') {
      expect(allRes.hits.map((h) => h.id)).toContain('e1');
      expect(allRes.hits.map((h) => h.id)).toContain('e2');
      // Tag boost prioritizes e3 where "budget" is a tag
      expect(allRes.hits[0]?.id).toBe('e3');
    }

    // Scoped to single room
    postRequest({ type: 'SEARCH', requestId: '2', query: 'budget', roomIds: ['room-a'] });
    const scopedRes = received.at(-1);
    if (scopedRes?.type === 'RESULTS') {
      expect(scopedRes.hits.map((h) => h.id)).toEqual(['e1']);
    }
  });

  it('supports incremental UPSERT (add & update) and DELETE', () => {
    postRequest({ type: 'HYDRATE', records: [] });

    postRequest({
      type: 'UPSERT',
      record: {
        id: 'e1',
        roomId: 'r1',
        type: 'text',
        content: 'Initial alpha memo',
        tags: [],
        createdAt: 1000,
      },
    });

    postRequest({ type: 'SEARCH', requestId: '1', query: 'alpha' });
    let res = received.at(-1);
    expect(res?.type === 'RESULTS' && res.hits.map((h) => h.id)).toEqual(['e1']);

    // Update same id with new content
    postRequest({
      type: 'UPSERT',
      record: {
        id: 'e1',
        roomId: 'r1',
        type: 'text',
        content: 'Updated omega memo',
        tags: ['done'],
        createdAt: 1000,
      },
    });

    postRequest({ type: 'SEARCH', requestId: '2', query: 'alpha' });
    res = received.at(-1);
    expect(res?.type === 'RESULTS' && res.hits).toEqual([]);

    postRequest({ type: 'SEARCH', requestId: '3', query: 'omega' });
    res = received.at(-1);
    expect(res?.type === 'RESULTS' && res.hits.map((h) => h.id)).toEqual(['e1']);

    // Delete existing and non-existing IDs safely
    postRequest({ type: 'DELETE', id: 'e1' });
    postRequest({ type: 'DELETE', id: 'does-not-exist' });

    postRequest({ type: 'SEARCH', requestId: '4', query: 'omega' });
    res = received.at(-1);
    expect(res?.type === 'RESULTS' && res.hits).toEqual([]);
  });

  it('handles empty queries, special characters, and large datasets cleanly', () => {
    const bulk: EntryIndexRecord[] = Array.from({ length: 300 }, (_, i) => ({
      id: `bulk-${i}`,
      roomId: i % 2 === 0 ? 'even' : 'odd',
      type: 'text',
      content:
        i === 0
          ? 'XSS check <script>alert("x")</script> & regex [a-z]+ (test)'
          : `Vault searchable entry number ${i}`,
      tags: ['bulk'],
      createdAt: 1000 + i,
    }));

    postRequest({ type: 'HYDRATE', records: bulk });

    // Empty / whitespace queries return empty list
    postRequest({ type: 'SEARCH', requestId: 'empty', query: '   ' });
    let res = received.at(-1);
    expect(res).toEqual({ type: 'RESULTS', requestId: 'empty', hits: [] });

    // Special regex / HTML chars do not throw
    postRequest({ type: 'SEARCH', requestId: 'special', query: '<script> [a-z]+' });
    res = received.at(-1);
    expect(res?.type).toBe('RESULTS');
    if (res?.type === 'RESULTS') {
      expect(res.hits.some((h) => h.id === 'bulk-0')).toBe(true);
    }

    // Large result set capped at 50 hits
    postRequest({ type: 'SEARCH', requestId: 'cap', query: 'searchable' });
    res = received.at(-1);
    if (res?.type === 'RESULTS') {
      expect(res.hits).toHaveLength(50);
    }
  });
});
