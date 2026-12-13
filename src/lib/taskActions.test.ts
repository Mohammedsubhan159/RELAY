import { describe, expect, it } from 'vitest';
import {
  addBlockerToTask,
  createTaskRecord,
  dateInputToIso,
  editBlockerOnTask,
  isoToDateInput,
  parseTagsInput,
  removeBlockerFromTask,
  toggleBlockerResolvedOnTask,
  updateTaskRecord,
  validateBlockerDescription,
  validateTaskInput,
} from './taskActions';
import { computeTaskRiskScore } from './riskEngine';
import { computeDashboardMetrics } from './metrics';
import {
  createSeedRelayPayload,
  hydrateHandovers,
  hydrateTasks,
  loadRelayState,
  saveRelayState,
} from './storage';
import type { StorageLike } from './storage';
import { MOCK_USERS } from '../data/mock';

const NOW = new Date('2026-06-15T12:00:00.000Z');
const ALICE = MOCK_USERS[0];
const BOB = MOCK_USERS[1];

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('Phase 2B Task Lifecycle & Validation', () => {
  it('validates required task title and optional deadline format', () => {
    expect(validateTaskInput({ title: '   ' })).toEqual({
      valid: false,
      errors: { title: 'Task title is required.' },
    });

    expect(
      validateTaskInput({ title: 'Valid task', deadline: 'not-a-date' }),
    ).toEqual({
      valid: false,
      errors: { deadline: 'Please enter a valid deadline date.' },
    });

    expect(
      validateTaskInput({ title: 'Valid task', deadline: '2026-06-20' }),
    ).toEqual({
      valid: true,
      errors: {},
    });

    expect(validateBlockerDescription('   ')).toBe('Blocker description is required.');
    expect(validateBlockerDescription('Waiting on DNS')).toBeNull();
  });

  it('creates a task with trimmed fields, parsed tags, and optional initial blocker', () => {
    const task = createTaskRecord(
      {
        title: '  Rotate API keys  ',
        description: '  Rotate production webhook secrets.  ',
        status: 'in_progress',
        priority: 'high',
        owner: ALICE,
        assignees: [BOB],
        deadline: '2026-06-20',
        tags: parseTagsInput('security, backend, Security,  '),
        initialBlockerDescription: '  Pending vault access  ',
      },
      ALICE,
      NOW,
    );

    expect(task.id).toMatch(/^t-/);
    expect(task.title).toBe('Rotate API keys');
    expect(task.description).toBe('Rotate production webhook secrets.');
    expect(task.owner?.id).toBe(ALICE.id);
    expect(task.assignees.map((u) => u.id)).toEqual([ALICE.id, BOB.id]);
    expect(task.tags).toEqual(['security', 'backend']);
    expect(task.blockers).toHaveLength(1);
    expect(task.blockers[0].description).toBe('Pending vault access');
    expect(task.blockers[0].resolved).toBe(false);

    const risk = computeTaskRiskScore(task, NOW);
    expect(risk.score).toBe(15); // 1 unresolved blocker
  });

  it('edits task details while preserving id and createdAt', () => {
    const created = createTaskRecord(
      {
        title: 'Initial title',
        description: '',
        status: 'not_started',
        priority: 'low',
        owner: undefined,
        assignees: [],
        deadline: undefined,
        tags: [],
      },
      ALICE,
      NOW,
    );

    const later = new Date('2026-06-15T14:00:00.000Z');
    const edited = updateTaskRecord(
      created,
      {
        title: 'Updated title',
        description: 'Added actionable context.',
        priority: 'urgent',
        tags: ['core', 'backend'],
      },
      later,
    );

    expect(edited.id).toBe(created.id);
    expect(edited.createdAt).toBe(created.createdAt);
    expect(edited.updatedAt).toBe(later.toISOString());
    expect(edited.title).toBe('Updated title');
    expect(edited.description).toBe('Added actionable context.');
    expect(edited.priority).toBe('urgent');
    expect(edited.tags).toEqual(['core', 'backend']);
  });

  it('assigns, changes, and removes task owners and updates coverage metrics', () => {
    const seed = createSeedRelayPayload();
    const unowned = seed.tasks.find((t) => !t.owner)!;

    // Assign owner to unowned task t2
    const assigned = updateTaskRecord(unowned, { owner: BOB }, NOW);
    expect(assigned.owner?.id).toBe(BOB.id);
    expect(assigned.assignees.map((u) => u.id)).toContain(BOB.id);

    // Reassign owner
    const reassigned = updateTaskRecord(assigned, { owner: ALICE }, NOW);
    expect(reassigned.owner?.id).toBe(ALICE.id);

    // Remove owner
    const removed = updateTaskRecord(reassigned, { owner: undefined }, NOW);
    expect(removed.owner).toBeUndefined();
    expect(computeTaskRiskScore(removed, NOW).score).toBe(35); // no owner +20, no deadline +15

    // Verify owner coverage metric updates when all tasks are owned
    const allOwnedTasks = hydrateTasks(
      seed.tasks.map((t) => (t.id === unowned.id ? assigned : t)),
    );
    const metrics = computeDashboardMetrics(allOwnedTasks, []);
    const coverage = metrics.find((m) => m.id === 'm6')!;
    expect(coverage.value).toBe('100%');
  });

  it('sets, edits, and removes deadlines and recalculates overdue risk accurately', () => {
    const task = createTaskRecord(
      {
        title: 'Deadline test',
        description: 'Has context',
        status: 'in_progress',
        priority: 'medium',
        owner: ALICE,
        assignees: [ALICE],
        deadline: undefined,
        tags: ['frontend'],
      },
      ALICE,
      NOW,
    );

    // No deadline -> +15
    expect(computeTaskRiskScore(task, NOW).score).toBe(15);

    // Future deadline -> 0
    const withFuture = updateTaskRecord(task, { deadline: '2026-06-20' }, NOW);
    expect(isoToDateInput(withFuture.deadline)).toBe('2026-06-20');
    expect(computeTaskRiskScore(withFuture, NOW).score).toBe(0);

    // Same-day local date is end-of-day, not overdue mid-day
    const dueTodayIso = dateInputToIso('2026-06-15');
    expect(dueTodayIso).toBeDefined();
    expect(new Date(dueTodayIso!).getTime()).toBeGreaterThan(NOW.getTime());

    // Past deadline -> overdue (+20)
    const withPast = updateTaskRecord(withFuture, { deadline: '2026-06-10' }, NOW);
    const pastRisk = computeTaskRiskScore(withPast, NOW);
    expect(pastRisk.score).toBe(20);
    expect(pastRisk.flags.map((f) => f.type)).toContain('overdue');

    // Remove deadline -> reverts from overdue (+20) to no_deadline (+15)
    const cleared = updateTaskRecord(withPast, { deadline: undefined }, NOW);
    expect(cleared.deadline).toBeUndefined();
    expect(computeTaskRiskScore(cleared, NOW).score).toBe(15);
  });

  it('transitions statuses and prevents completed tasks from contributing active risk', () => {
    const risky = createTaskRecord(
      {
        title: 'Risky work',
        description: '',
        status: 'in_progress',
        priority: 'urgent',
        owner: undefined,
        assignees: [],
        deadline: '2026-06-10',
        tags: ['core', 'migration', 'auth'],
        initialBlockerDescription: 'Blocked on vendor',
      },
      ALICE,
      NOW,
    );

    expect(computeTaskRiskScore(risky, NOW).score).toBe(75); // critical

    const blocked = updateTaskRecord(risky, { status: 'blocked' }, NOW);
    expect(blocked.status).toBe('blocked');
    expect(computeTaskRiskScore(blocked, NOW).score).toBe(75);

    const completed = updateTaskRecord(blocked, { status: 'completed' }, NOW);
    const completedRisk = computeTaskRiskScore(completed, NOW);
    expect(completedRisk.score).toBe(0);
    expect(completedRisk.level).toBe('low');
    expect(completedRisk.flags).toEqual([]);
  });

  it('adds, edits, resolves/reopens, and removes blockers with immediate risk recalculation', () => {
    let task = createTaskRecord(
      {
        title: 'Blocker workflow',
        description: 'Deploy gateway',
        status: 'in_progress',
        priority: 'high',
        owner: ALICE,
        assignees: [ALICE],
        deadline: '2026-06-20',
        tags: ['infra'],
      },
      ALICE,
      NOW,
    );
    expect(computeTaskRiskScore(task, NOW).score).toBe(0);

    // Add 1st blocker -> +15
    task = addBlockerToTask(task, 'VPC peering pending', BOB, NOW);
    expect(task.blockers).toHaveLength(1);
    expect(computeTaskRiskScore(task, NOW).score).toBe(15);

    // Edit blocker description
    const bId = task.blockers[0].id;
    task = editBlockerOnTask(task, bId, 'VPC peering awaiting NetOps sign-off', NOW);
    expect(task.blockers[0].description).toBe('VPC peering awaiting NetOps sign-off');

    // Add 2nd blocker -> +25 cap
    task = addBlockerToTask(task, 'TLS cert expired', ALICE, NOW);
    expect(computeTaskRiskScore(task, NOW).score).toBe(25);

    // Resolve 1st blocker -> drops to +15
    task = toggleBlockerResolvedOnTask(task, bId, NOW);
    expect(task.blockers[0].resolved).toBe(true);
    expect(task.blockers[0].resolvedAt).toBe(NOW.toISOString());
    expect(computeTaskRiskScore(task, NOW).score).toBe(15);

    // Reopen 1st blocker -> returns to +25
    task = toggleBlockerResolvedOnTask(task, bId, NOW);
    expect(task.blockers[0].resolved).toBe(false);
    expect(task.blockers[0].resolvedAt).toBeUndefined();
    expect(computeTaskRiskScore(task, NOW).score).toBe(25);

    // Remove both blockers -> returns to 0
    const b2Id = task.blockers[1].id;
    task = removeBlockerFromTask(task, bId, NOW);
    task = removeBlockerFromTask(task, b2Id, NOW);
    expect(task.blockers).toHaveLength(0);
    expect(computeTaskRiskScore(task, NOW).score).toBe(0);
  });

  it('persists task mutations across reloads and recalculates linked handovers immediately', () => {
    const storage = createMemoryStorage();
    const initial = loadRelayState(storage).state;

    // Resolve blocker b1 on t1, assign owner + future deadline to t2, and add a new task
    const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();
    const created = createTaskRecord(
      {
        title: 'Verify failover runbook',
        description: 'Test failover in staging.',
        status: 'in_progress',
        priority: 'high',
        owner: ALICE,
        assignees: [ALICE],
        deadline: futureDate,
        tags: ['infra'],
      },
      ALICE,
    );

    const updatedTasks = [
      created,
      ...initial.tasks.map((t) => {
        if (t.id === 't1') {
          return toggleBlockerResolvedOnTask(t, 'b1');
        }
        if (t.id === 't2') {
          return updateTaskRecord(t, { owner: BOB, deadline: futureDate });
        }
        return t;
      }),
    ];

    const saveRes = saveRelayState({ ...initial, tasks: updatedTasks }, storage);
    expect(saveRes.ok).toBe(true);

    // Reload from localStorage
    const reloaded = loadRelayState(storage);
    expect(reloaded.status).toBe('loaded');

    const hydratedTasks = hydrateTasks(reloaded.state.tasks);
    expect(hydratedTasks.some((t) => t.id === created.id && t.title === 'Verify failover runbook')).toBe(true);

    const hydratedHandovers = hydrateHandovers(reloaded.state.handovers, hydratedTasks);
    const h1 = hydratedHandovers.find((h) => h.id === 'h1')!;

    // h1 originally scored 60:
    // - b1 resolved on t1 -> only 1 blocker remains (t3) -> Unresolved blockers drops 25 -> 15 (-10)
    // - t2 now has owner + deadline -> Missing ownership drops 10 -> 0 (-10), Missing deadlines drops 5 -> 0 (-5)
    // Expected h1 score: 60 - 10 - 10 - 5 = 35 (medium)
    expect(h1.riskScore).toBe(35);
    expect(h1.riskLevel).toBe('medium');
    expect(h1.tasks.find((t) => t.id === 't2')?.owner?.id).toBe(BOB.id);
    expect(h1.tasks.find((t) => t.id === 't1')?.blockers[0].resolved).toBe(true);
  });
});
