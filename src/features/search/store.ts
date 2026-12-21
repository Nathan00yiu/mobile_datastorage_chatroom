import { create } from 'zustand';
import { getRepositories } from '@/data/repositories/container';
import type { EntryIndexRecord } from '@/data/repositories/types';
import type { SearchHit, SearchWorkerResponse } from '@/workers/search.worker';

export type SearchScope = 'room' | 'descendants' | 'vault';

interface SearchState {
  isOpen: boolean;
  query: string;
  scope: SearchScope;
  results: SearchHit[];
  isSearching: boolean;
  isReady: boolean;

  openSearch: () => void;
  closeSearch: () => void;
  setQuery: (query: string) => void;
  setScope: (scope: SearchScope) => void;
  hydrateIndex: () => Promise<void>;
  upsertRecord: (record: EntryIndexRecord) => void;
  removeRecord: (id: string) => void;
  runSearch: (query: string, roomIds?: string[]) => void;
}

let worker: Worker | null = null;
let latestRequestId = 0;

function getSearchWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!worker) {
    worker = new Worker(new URL('../../workers/search.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (e: MessageEvent<SearchWorkerResponse>) => {
      const msg = e.data;
      if (msg.type === 'READY') {
        useSearchStore.setState({ isReady: true });
      } else if (msg.type === 'RESULTS') {
        if (msg.requestId === String(latestRequestId)) {
          useSearchStore.setState({ results: msg.hits, isSearching: false });
        }
      }
    };
  }
  return worker;
}

export const useSearchStore = create<SearchState>((set) => ({
  isOpen: false,
  query: '',
  scope: 'vault',
  results: [],
  isSearching: false,
  isReady: false,

  openSearch: () => set({ isOpen: true }),
  closeSearch: () => set({ isOpen: false }),
  setQuery: (query) => set({ query }),
  setScope: (scope) => set({ scope }),

  hydrateIndex: async () => {
    const w = getSearchWorker();
    if (!w) return;
    const records = await getRepositories().entries.getAllForIndexing();
    w.postMessage({ type: 'HYDRATE', records });
  },

  upsertRecord: (record) => {
    getSearchWorker()?.postMessage({ type: 'UPSERT', record });
  },

  removeRecord: (id) => {
    getSearchWorker()?.postMessage({ type: 'DELETE', id });
  },

  runSearch: (query, roomIds) => {
    const w = getSearchWorker();
    if (!w) return;
    if (!query.trim()) {
      set({ results: [], isSearching: false });
      return;
    }
    latestRequestId += 1;
    set({ isSearching: true });
    w.postMessage({
      type: 'SEARCH',
      requestId: String(latestRequestId),
      query,
      roomIds,
    });
  },
}));
