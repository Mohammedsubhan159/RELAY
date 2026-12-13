/**
 * Canonical risk-scoring engine for RELAY.
 * All pages that display a risk score or factor breakdown must use this module.
 * No circular dependency: high_complexity is derived from task properties only,
 * never from task.riskFlags.
 */

import type { RiskLevel, RiskFlag, RiskFlagType, Task } from '../types';

// ─── Public types ─────────────────────────────────────────────────────────────

/**
 * Subset of Task fields required to compute a risk score.
 * Using Pick ensures we stay in sync with the Task interface without duplicating it.
 */
export type TaskInput = Pick<
  Task,
  'id' | 'owner' | 'deadline' | 'status' | 'blockers' | 'description' | 'tags'
>;

export interface ScoreFactor {
  label: string;
  weight: number;   // maximum points this factor can contribute
  value: number;    // actual points contributed
  description: string;
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

const COMPLEX_TAGS = ['algorithm', 'migration', 'core', 'complex'];

function isHighComplexity(task: TaskInput): boolean {
  return (
    task.tags.length >= 3 ||
    task.tags.some((t) => COMPLEX_TAGS.includes(t))
  );
}

function isOverdue(task: TaskInput): boolean {
  return (
    !!task.deadline &&
    new Date(task.deadline) < new Date() &&
    task.status !== 'completed'
  );
}

function activeBlockerCount(task: TaskInput): number {
  return task.blockers.filter((b) => !b.resolved).length;
}

function makeFlag(
  task: TaskInput,
  type: RiskFlagType,
  message: string,
  severity: RiskLevel,
): RiskFlag {
  return { id: `rf-${task.id}-${type}`, type, message, severity };
}

// ─── Exports ──────────────────────────────────────────────────────────────────

/**
 * Returns the full 6-factor breakdown for display in the Risk Breakdown panel.
 * Factors are computed deterministically from task properties only.
 */
export function getFactorBreakdown(task: TaskInput): ScoreFactor[] {
  const blockers = activeBlockerCount(task);
  const overdue = isOverdue(task);
  const complex = isHighComplexity(task);

  return [
    {
      label: 'Owner assigned',
      weight: 20,
      value: task.owner ? 0 : 20,
      description: task.owner
        ? `Owned by ${(task.owner as { name: string }).name}`
        : 'No owner — full 20 pts risk',
    },
    {
      label: 'Deadline set',
      weight: 15,
      value: task.deadline ? 0 : 15,
      description: task.deadline ? 'Deadline is set' : 'No deadline — 15 pts risk',
    },
    {
      label: 'Overdue',
      weight: 20,
      value: overdue ? 20 : 0,
      description: overdue ? 'Past deadline' : 'Not overdue',
    },
    {
      label: 'Active blockers',
      weight: 25,
      value: Math.min(25, blockers * 15),
      description:
        blockers > 0
          ? `${blockers} unresolved blocker${blockers > 1 ? 's' : ''}`
          : 'No blockers',
    },
    {
      label: 'Has description',
      weight: 10,
      value: task.description ? 0 : 10,
      description: task.description ? 'Description present' : 'Missing description',
    },
    {
      label: 'Complexity',
      weight: 10,
      value: complex ? 10 : 0,
      description: complex ? 'High complexity tags detected' : 'Normal complexity',
    },
  ];
}

/**
 * Computes the risk score, level, and flags for a task.
 * This is the single source of truth — call it in mock.ts and anywhere
 * a score needs to be derived programmatically.
 */
export function computeTaskRiskScore(task: TaskInput): {
  score: number;
  level: RiskLevel;
  flags: RiskFlag[];
} {
  const factors = getFactorBreakdown(task);
  const score = Math.min(100, factors.reduce((sum, f) => sum + f.value, 0));

  const level: RiskLevel =
    score >= 75 ? 'critical' :
    score >= 50 ? 'high' :
    score >= 25 ? 'medium' :
    'low';

  const flags: RiskFlag[] = [];

  if (!task.owner) {
    flags.push(makeFlag(task, 'no_owner', 'No owner assigned', 'high'));
  }
  if (!task.deadline) {
    flags.push(makeFlag(task, 'no_deadline', 'No deadline set', 'medium'));
  }
  if (isOverdue(task)) {
    flags.push(makeFlag(task, 'overdue', 'Task is past its deadline', 'high'));
  }
  const blockers = activeBlockerCount(task);
  if (blockers > 0) {
    flags.push(
      makeFlag(
        task,
        'unresolved_blocker',
        `${blockers} unresolved blocker${blockers > 1 ? 's' : ''}`,
        'high',
      ),
    );
  }
  if (!task.description) {
    flags.push(makeFlag(task, 'no_description', 'No description provided', 'medium'));
  }
  if (isHighComplexity(task)) {
    flags.push(makeFlag(task, 'high_complexity', 'High complexity — review carefully', 'medium'));
  }

  return { score, level, flags };
}
