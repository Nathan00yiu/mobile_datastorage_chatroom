import { describe, expect, it } from 'vitest';
import { CycleDetectedError, MaxDepthExceededError } from '@/domain/errors';
import type { Room } from '@/domain/models/room';
import { assertCanCreateChild, assertCanMoveRoom } from '@/domain/tree/depthGuard';

function makeRoom(id: string, parentId: string | null, depth: 1 | 2 | 3, path: string): Room {
  return {
    id,
    parentId,
    depth,
    path,
    name: id,
    icon: '💬',
    description: '',
    sortOrder: 0,
    isPinned: false,
    isArchived: false,
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
  };
}

describe('depthGuard', () => {
  const l1 = makeRoom('r1', null, 1, '/r1');
  const l2 = makeRoom('r2', 'r1', 2, '/r1/r2');
  const l3 = makeRoom('r3', 'r2', 3, '/r1/r2/r3');
  const otherL1 = makeRoom('other1', null, 1, '/other1');
  const otherL2 = makeRoom('other2', 'other1', 2, '/other1/other2');
  const all = [l1, l2, l3, otherL1, otherL2];

  it('allows creating Level 1, 2, and 3 rooms, and rejects Level 4', () => {
    expect(assertCanCreateChild(null)).toBe(1);
    expect(assertCanCreateChild(l1)).toBe(2);
    expect(assertCanCreateChild(l2)).toBe(3);
    expect(() => assertCanCreateChild(l3)).toThrow(MaxDepthExceededError);
  });

  it('prevents moving a room into itself or its own descendant', () => {
    expect(() => assertCanMoveRoom(l1, l1, all)).toThrow(CycleDetectedError);
    expect(() => assertCanMoveRoom(l1, l2, all)).toThrow(CycleDetectedError);
    expect(() => assertCanMoveRoom(l1, l3, all)).toThrow(CycleDetectedError);
  });

  it('prevents moving a subtree if resulting depth exceeds 3', () => {
    // l2 has child l3 (subtreeHeight = 1). Moving l2 under otherL2 (depth 2) would put l3 at depth 4.
    expect(() => assertCanMoveRoom(l2, otherL2, all)).toThrow(MaxDepthExceededError);
    // Moving l2 under otherL1 (depth 1) puts l2 at depth 2 and l3 at depth 3 -> allowed!
    expect(assertCanMoveRoom(l2, otherL1, all)).toBe(2);
  });
});
