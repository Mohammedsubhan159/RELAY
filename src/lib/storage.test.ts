import { describe, expect, it } from 'vitest';
import {
  CURRENT_STORAGE_VERSION,
  STORAGE_KEY,
  createSeedRelayPayload,
  hydrateHandovers,
  hydrateTasks,
  loadRelayState,
  migrateRelayPayload,
  resetDemoStorage,
  saveRelayState,
} from './storage';
import type { StorageLike } from './storage';
import { MOCK_USERS } from '../data/mock';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  dump: () => Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe('Phase 2A persistence layer (storage.ts)', () => {
  it('seeds initial demo data when storage is empty and stores taskIds without embedded tasks', () => {
    const storage = createMemoryStorage();
    const res = loadRelayState(storage);

    expect(res.status).toBe('seeded');
    expect(res.error).toBeUndefined();
    expect(res.state.version).toBe(CURRENT_STORAGE_VERSION);
    expect(res.state.tasks.length).toBeGreaterThan(0);
    expect(res.state.handovers.length).toBeGreaterThan(0);

    const storedRaw = JSON.parse(storage.dump()[STORAGE_KEY]);
    expect(storedRaw.version).toBe(1);
    for (const h of storedRaw.handovers) {
      expect(Array.isArray(h.taskIds)).toBe(true);
      expect('tasks' in h).toBe(false);
    }
  });

  it('persists and reloads updated state across restarts', () => {
    const storage = createMemoryStorage();
    const seed = createSeedRelayPayload();

    const modified = {
      ...seed,
      tasks: [
        {
          ...seed.tasks[0],
          title: 'Updated canonical task title',
        },
        ...seed.tasks.slice(1),
      ],
      handovers: [
        {
          ...seed.handovers[0],
          title: 'Updated handover draft',
        },
        ...seed.handovers.slice(1),
      ],
    };

    const saveRes = saveRelayState(modified, storage);
    expect(saveRes.ok).toBe(true);

    const loaded = loadRelayState(storage);
    expect(loaded.status).toBe('loaded');
    expect(loaded.state.tasks[0].title).toBe('Updated canonical task title');
    expect(loaded.state.handovers[0].title).toBe('Updated handover draft');
  });

  it('migrates legacy v0 payload with embedded tasks inside handovers to v1 taskIds', () => {
    const seed = createSeedRelayPayload();
    const legacyTask = {
      id: 't-legacy',
      title: 'Legacy embedded task',
      description: 'Migrated from v0 handover',
      status: 'in_progress',
      priority: 'high',
      owner: MOCK_USERS[0],
      assignees: [MOCK_USERS[0]],
      createdAt: '2026-06-01T10:00:00.000Z',
      updatedAt: '2026-06-02T10:00:00.000Z',
      tags: ['migration'],
      blockers: [],
      riskScore: 99, // stale embedded score should be discarded
      riskLevel: 'critical',
      riskFlags: [],
    };

    const legacyPayload = {
      tasks: seed.tasks,
      handovers: [
        {
          id: 'h-legacy',
          title: 'Legacy Handover',
          status: 'draft',
          fromUser: MOCK_USERS[0],
          toUser: MOCK_USERS[1],
          team: 'Platform',
          createdAt: '2026-06-01T10:00:00.000Z',
          updatedAt: '2026-06-02T10:00:00.000Z',
          scheduledFor: '2026-06-05T10:00:00.000Z',
          tasks: [legacyTask, seed.tasks[0]],
          summary: 'Legacy summary',
          nextSteps: [],
          notes: '',
          acknowledged: false,
          riskScore: 88,
          riskLevel: 'critical',
          riskFlags: [],
        },
      ],
      activity: seed.activity,
    };

    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify(legacyPayload),
    });

    const loaded = loadRelayState(storage);
    expect(loaded.status).toBe('migrated');
    expect(loaded.state.version).toBe(CURRENT_STORAGE_VERSION);
    expect(loaded.state.handovers[0].taskIds).toEqual(['t-legacy', seed.tasks[0].id]);
    expect(loaded.state.tasks.some((t) => t.id === 't-legacy')).toBe(true);

    const rewritten = JSON.parse(storage.dump()[STORAGE_KEY]);
    expect(rewritten.version).toBe(1);
    expect('tasks' in rewritten.handovers[0]).toBe(false);
  });

  it('recovers safely from corrupted JSON and invalid schemas', () => {
    const corruptJsonStorage = createMemoryStorage({
      [STORAGE_KEY]: '{not valid json!!!',
    });
    const res1 = loadRelayState(corruptJsonStorage);
    expect(res1.status).toBe('recovered');
    expect(res1.error).toMatch(/corrupted/i);
    expect(res1.state.tasks.length).toBeGreaterThan(0);

    const badSchemaStorage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        version: 1,
        tasks: 'invalid',
        handovers: [],
      }),
    });
    const res2 = loadRelayState(badSchemaStorage);
    expect(res2.status).toBe('recovered');
    expect(res2.error).toMatch(/invalid/i);
    expect(res2.state.tasks.length).toBeGreaterThan(0);

    const futureVersion = migrateRelayPayload({
      version: 99,
      tasks: [],
      handovers: [],
    });
    expect(futureVersion).toBeNull();
  });

  it('handles storage write failures gracefully without throwing', () => {
    const throwingStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };

    const res = saveRelayState(createSeedRelayPayload(), throwingStorage);
    expect(res.ok).toBe(false);
    expect(res.error).toContain('QuotaExceededError');
  });

  it('resets workspace back to fresh seeded demo data', () => {
    const storage = createMemoryStorage();
    const seed = createSeedRelayPayload();
    saveRelayState(
      {
        ...seed,
        tasks: [],
        handovers: [],
      },
      storage,
    );

    const reset = resetDemoStorage(storage);
    expect(reset.error).toBeUndefined();
    expect(reset.state.tasks.length).toBe(seed.tasks.length);
    expect(reset.state.handovers.length).toBe(seed.handovers.length);

    const reloaded = loadRelayState(storage);
    expect(reloaded.status).toBe('loaded');
    expect(reloaded.state.tasks.length).toBe(seed.tasks.length);
  });
});

describe('Canonical task-to-handover hydration', () => {
  it('propagates canonical task edits automatically into referencing handovers and recalculates risk', () => {
    const seed = createSeedRelayPayload();
    const initialTasks = hydrateTasks(seed.tasks);
    const initialHandovers = hydrateHandovers(seed.handovers, initialTasks);

    const h1Before = initialHandovers.find((h) => h.id === 'h1')!;
    expect(h1Before.riskScore).toBe(60);

    // Edit t2 in the canonical task store: assign an owner and set a future deadline
    const futureDeadline = new Date(Date.now() + 7 * 86400000).toISOString();
    const updatedPersistedTasks = seed.tasks.map((t) =>
      t.id === 't2'
        ? {
            ...t,
            owner: MOCK_USERS[2],
            deadline: futureDeadline,
          }
        : t,
    );

    const updatedTasks = hydrateTasks(updatedPersistedTasks);
    const updatedHandovers = hydrateHandovers(seed.handovers, updatedTasks);

    const t2After = updatedTasks.find((t) => t.id === 't2')!;
    const h1After = updatedHandovers.find((h) => h.id === 'h1')!;

    expect(t2After.riskScore).toBe(0);
    // Missing ownership (-10) and Missing deadlines (-5) removed from h1 -> 60 - 15 = 45 (medium)
    expect(h1After.riskScore).toBe(45);
    expect(h1After.riskLevel).toBe('medium');
    expect(h1After.tasks.find((t) => t.id === 't2')?.owner?.id).toBe(MOCK_USERS[2].id);
  });

  it('ignores missing taskIds safely when hydrating handovers', () => {
    const seed = createSeedRelayPayload();
    const tasks = hydrateTasks(seed.tasks);
    const handovers = hydrateHandovers(
      [
        {
          ...seed.handovers[0],
          taskIds: ['non-existent-id', 't1'],
        },
      ],
      tasks,
    );

    expect(handovers[0].tasks.map((t) => t.id)).toEqual(['t1']);
  });
});
