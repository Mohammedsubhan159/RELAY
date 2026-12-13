import { describe, expect, it } from 'vitest';
import {
  computeHandoverRiskScore,
  computeTaskRiskScore,
  getFactorBreakdown,
  getHandoverFactorBreakdown,
  scoreToRiskLevel,
} from './riskEngine';
import { computeDashboardMetrics } from './metrics';
import { MOCK_HANDOVERS, MOCK_TASKS, MOCK_USERS } from '../data/mock';
import type { Handover, Task, User } from '../types';

const NOW = new Date('2026-06-15T12:00:00.000Z');
const ALICE: User = MOCK_USERS[0];
const BOB: User = MOCK_USERS[1];

function makeTask(overrides: Partial<Task> = {}): Task {
  const base: Task = {
    id: 'task-1',
    title: 'Sample task',
    description: 'Clear actionable context.',
    status: 'in_progress',
    priority: 'medium',
    owner: ALICE,
    assignees: [ALICE],
    deadline: '2026-06-20T12:00:00.000Z',
    createdAt: '2026-06-10T12:00:00.000Z',
    updatedAt: '2026-06-14T12:00:00.000Z',
    tags: ['frontend'],
    blockers: [],
    riskScore: 0,
    riskLevel: 'low',
    riskFlags: [],
    ...overrides,
  };
  const evaluated = computeTaskRiskScore(base, NOW);
  return {
    ...base,
    riskScore: evaluated.score,
    riskLevel: evaluated.level,
    riskFlags: evaluated.flags,
  };
}

function makeHandover(overrides: Partial<Handover> = {}): Handover {
  const base: Handover = {
    id: 'ho-1',
    title: 'Shift Handover',
    status: 'pending_review',
    fromUser: ALICE,
    toUser: BOB,
    team: 'Platform',
    createdAt: '2026-06-14T12:00:00.000Z',
    updatedAt: '2026-06-15T10:00:00.000Z',
    scheduledFor: '2026-06-16T12:00:00.000Z',
    tasks: [],
    summary: 'Handover summary',
    nextSteps: [
      {
        id: 'ns-1',
        description: 'Confirm deployment window',
        assignee: BOB,
        completed: false,
      },
    ],
    riskScore: 0,
    riskLevel: 'low',
    riskFlags: [],
    notes: '',
    acknowledged: true,
    ...overrides,
  };
  const evaluated = computeHandoverRiskScore(base, NOW);
  return {
    ...base,
    riskScore: evaluated.score,
    riskLevel: evaluated.level,
    riskFlags: evaluated.flags,
  };
}

describe('scoreToRiskLevel', () => {
  it('maps boundary values to canonical levels', () => {
    expect(scoreToRiskLevel(0)).toBe('low');
    expect(scoreToRiskLevel(24)).toBe('low');
    expect(scoreToRiskLevel(25)).toBe('medium');
    expect(scoreToRiskLevel(49)).toBe('medium');
    expect(scoreToRiskLevel(50)).toBe('high');
    expect(scoreToRiskLevel(74)).toBe('high');
    expect(scoreToRiskLevel(75)).toBe('critical');
    expect(scoreToRiskLevel(100)).toBe('critical');
  });
});

describe('computeTaskRiskScore', () => {
  it('scores a healthy task at 0 (low) with no flags', () => {
    const task = makeTask();
    const res = computeTaskRiskScore(task, NOW);
    expect(res.score).toBe(0);
    expect(res.level).toBe('low');
    expect(res.flags).toEqual([]);
  });

  it('weights all 6 task factors accurately up to 100', () => {
    const task = makeTask({
      owner: undefined,
      deadline: '2026-06-10T12:00:00.000Z', // overdue (+20)
      description: '   ',                  // whitespace-only (+10)
      tags: ['core', 'auth', 'backend'],    // complexity (+10)
      blockers: [
        { id: 'b1', description: 'B1', raisedBy: ALICE, raisedAt: NOW.toISOString(), resolved: false },
        { id: 'b2', description: 'B2', raisedBy: ALICE, raisedAt: NOW.toISOString(), resolved: false },
      ], // 2 unresolved blockers (+25 cap)
    });

    const res = computeTaskRiskScore(task, NOW);
    // 20 (no owner) + 20 (overdue) + 25 (2 blockers) + 10 (no desc) + 10 (complexity) = 85
    expect(res.score).toBe(85);
    expect(res.level).toBe('critical');
    expect(res.flags.map((f) => f.type)).toEqual([
      'no_owner',
      'overdue',
      'unresolved_blocker',
      'no_description',
      'high_complexity',
    ]);

    const breakdownSum = getFactorBreakdown(task, NOW).reduce((s, f) => s + f.value, 0);
    expect(breakdownSum).toBe(res.score);
  });

  it('counts blocked status without blocker records as 1 implicit blocker', () => {
    const task = makeTask({ status: 'blocked', blockers: [] });
    const res = computeTaskRiskScore(task, NOW);
    expect(res.score).toBe(15);
    expect(res.flags.map((f) => f.type)).toContain('unresolved_blocker');
  });

  it('zeros out risk and flags for completed tasks', () => {
    const task = makeTask({
      status: 'completed',
      owner: undefined,
      deadline: undefined,
      description: '',
      tags: ['core', 'migration', 'complex'],
      blockers: [
        { id: 'b1', description: 'Old', raisedBy: ALICE, raisedAt: NOW.toISOString(), resolved: false },
      ],
    });
    const res = computeTaskRiskScore(task, NOW);
    expect(res.score).toBe(0);
    expect(res.level).toBe('low');
    expect(res.flags).toEqual([]);
  });
});

describe('computeHandoverRiskScore', () => {
  it('does not allow bundling low-risk tasks to hide a single critical task', () => {
    const criticalTask = makeTask({
      id: 'crit',
      owner: undefined,
      deadline: '2026-06-10T12:00:00.000Z',
      description: '',
      tags: ['migration'],
      blockers: [
        { id: 'b1', description: 'B1', raisedBy: ALICE, raisedAt: NOW.toISOString(), resolved: false },
        { id: 'b2', description: 'B2', raisedBy: ALICE, raisedAt: NOW.toISOString(), resolved: false },
      ],
    });
    expect(criticalTask.riskScore).toBe(85);

    const lowTasks = [1, 2, 3, 4, 5].map((n) => makeTask({ id: `low-${n}` }));
    for (const t of lowTasks) {
      expect(t.riskScore).toBe(0);
    }

    const soloHandover = makeHandover({
      tasks: [criticalTask],
      acknowledged: false,
      nextSteps: [],
    });
    const dilutedHandover = makeHandover({
      tasks: [criticalTask, ...lowTasks],
      acknowledged: false,
      nextSteps: [],
    });

    // 25 (2 blockers) + 10 (1 unowned) + 10 (1 overdue) + 0 (no missing deadline)
    // + 10 (5 complexity + 5 no description) + 10 (unacknowledged) + 10 (no next steps) = 75
    expect(soloHandover.riskScore).toBe(75);
    expect(soloHandover.riskLevel).toBe('critical');
    expect(dilutedHandover.riskScore).toBe(soloHandover.riskScore);
    expect(dilutedHandover.riskLevel).toBe('critical');
  });

  it('accounts for missing deadlines and high complexity without double-counting', () => {
    const tNoDeadline = makeTask({ id: 't-nd', deadline: undefined });
    const tComplex = makeTask({ id: 't-cx', tags: ['core', 'algorithm'] });

    const ho = makeHandover({
      tasks: [tNoDeadline, tComplex],
      acknowledged: true,
    });

    const factors = Object.fromEntries(
      getHandoverFactorBreakdown(ho, NOW).map((f) => [f.label, f.value]),
    );

    expect(factors['Unresolved blockers']).toBe(0);
    expect(factors['Missing ownership']).toBe(0);
    expect(factors['Overdue deadlines']).toBe(0);
    expect(factors['Missing deadlines']).toBe(5);
    expect(factors['Complexity & context gaps']).toBe(5);
    expect(factors['Acknowledgement']).toBe(0);
    expect(factors['Next steps defined']).toBe(0);

    // Total equals exact sum of factors (no extra peak-task overlap)
    expect(ho.riskScore).toBe(10);
    expect(ho.riskFlags.map((f) => f.type)).toEqual(
      expect.arrayContaining(['no_deadline', 'high_complexity']),
    );
  });

  it('traces every displayed flag of Platform Team Sprint 14 handover to non-zero factors', () => {
    const h1 = MOCK_HANDOVERS[0];
    const evalRes = computeHandoverRiskScore(h1);
    const factors = getHandoverFactorBreakdown(h1);
    const byLabel = Object.fromEntries(factors.map((f) => [f.label, f.value]));

    expect(byLabel['Unresolved blockers']).toBe(25);
    expect(byLabel['Missing ownership']).toBe(10);
    expect(byLabel['Overdue deadlines']).toBe(0);
    expect(byLabel['Missing deadlines']).toBe(5);
    expect(byLabel['Complexity & context gaps']).toBe(10);
    expect(byLabel['Acknowledgement']).toBe(10);
    expect(byLabel['Next steps defined']).toBe(0);

    const breakdownSum = factors.reduce((s, f) => s + f.value, 0);
    expect(breakdownSum).toBe(60);
    expect(h1.riskScore).toBe(breakdownSum);
    expect(evalRes.score).toBe(breakdownSum);
    expect(h1.riskLevel).toBe('high');

    expect(h1.riskFlags.map((f) => f.type)).toEqual([
      'unresolved_blocker',
      'no_owner',
      'high_complexity',
      'no_deadline',
      'unacknowledged',
    ]);
  });

  it('scores unacknowledged and missing-next-steps handover factors accurately', () => {
    const cleanTask = makeTask({ id: 'clean' });
    const ackedWithSteps = makeHandover({
      tasks: [cleanTask],
      acknowledged: true,
    });
    const unackedNoSteps = makeHandover({
      tasks: [cleanTask],
      acknowledged: false,
      nextSteps: [],
    });

    expect(ackedWithSteps.riskScore).toBe(0);
    expect(unackedNoSteps.riskScore).toBe(20);
    expect(unackedNoSteps.riskFlags.map((f) => f.type)).toEqual(
      expect.arrayContaining(['unacknowledged', 'missing_next_steps']),
    );
  });

  it('deduplicates repeated task risk flags across multiple tasks', () => {
    const t1 = makeTask({ id: 'u1', owner: undefined, deadline: undefined });
    const t2 = makeTask({ id: 'u2', owner: undefined, deadline: undefined });
    const t3 = makeTask({ id: 'u3', owner: undefined });

    const ho = makeHandover({
      tasks: [t1, t2, t3],
      acknowledged: true,
    });

    const ownerFlags = ho.riskFlags.filter((f) => f.type === 'no_owner');
    const deadlineFlags = ho.riskFlags.filter((f) => f.type === 'no_deadline');

    expect(ownerFlags).toHaveLength(1);
    expect(ownerFlags[0].message).toBe('3 tasks have no assigned owner');
    expect(deadlineFlags).toHaveLength(1);
    expect(deadlineFlags[0].message).toBe('2 tasks have no deadline set');
  });

  it('does not penalize archived handovers for missing acknowledgement or next steps', () => {
    const completedTask = makeTask({ id: 'done', status: 'completed' });
    const archived = makeHandover({
      status: 'archived',
      acknowledged: false,
      nextSteps: [],
      tasks: [completedTask],
    });
    expect(archived.riskScore).toBe(0);
    expect(archived.riskFlags).toEqual([]);
  });
});

describe('computeDashboardMetrics', () => {
  it('derives metrics consistently from live tasks and handovers', () => {
    const metrics = computeDashboardMetrics(MOCK_TASKS, MOCK_HANDOVERS);
    const byId = Object.fromEntries(metrics.map((m) => [m.id, m.value]));

    const expectedActive = MOCK_TASKS.filter((t) => t.status !== 'completed').length;
    const expectedAtRisk = MOCK_TASKS.filter(
      (t) => t.riskLevel === 'high' || t.riskLevel === 'critical',
    ).length;
    const expectedBlockers = MOCK_TASKS.filter((t) => t.status !== 'completed').reduce(
      (sum, t) => sum + t.blockers.filter((b) => !b.resolved).length,
      0,
    );
    const expectedPending = MOCK_HANDOVERS.filter(
      (h) => h.status === 'pending_review' || h.status === 'draft',
    ).length;

    expect(byId.m1).toBe(expectedActive);
    expect(byId.m2).toBe(expectedAtRisk);
    expect(byId.m3).toBe(expectedBlockers);
    expect(byId.m4).toBe(expectedPending);
  });
});
