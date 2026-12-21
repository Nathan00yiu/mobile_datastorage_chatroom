import { ulid } from 'ulid';

/** Generates a time-sortable ULID string for entities. */
export function generateId(): string {
  return ulid();
}
