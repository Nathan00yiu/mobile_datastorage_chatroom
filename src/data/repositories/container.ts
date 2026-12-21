import { IdbBlobRepository } from '../idb/idbBlobRepo';
import { IdbEntryRepository } from '../idb/idbEntryRepo';
import { IdbRoomRepository } from '../idb/idbRoomRepo';
import { IdbThemeRepository } from '../idb/idbThemeRepo';
import type { BlobRepository, EntryRepository, RoomRepository, ThemeRepository } from './types';

export interface RepositoryContainer {
  rooms: RoomRepository;
  entries: EntryRepository;
  themes: ThemeRepository;
  blobs: BlobRepository;
}

let activeContainer: RepositoryContainer = {
  rooms: new IdbRoomRepository(),
  entries: new IdbEntryRepository(),
  themes: new IdbThemeRepository(),
  blobs: new IdbBlobRepository(),
};

export function getRepositories(): RepositoryContainer {
  return activeContainer;
}

export function setRepositories(next: RepositoryContainer): void {
  activeContainer = next;
}
