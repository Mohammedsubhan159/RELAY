/**
 * Canonical risk-scoring engine for RELAY.
 * All pages that display a task or handover risk score, level, flags, or factor
 * breakdown must derive their values from this module.
 *
 * Task Risk Scoring (0–100, 6 mutually exclusive weighted factors):
 *  - Active blockers (max 25): 15 pts per unresolved blocker (capped at 25);
 *    a task with status 'blocked' and no blocker records counts as 1 implicit blocker.
 *  - No owner (max 20): 20 pts when no accountable owner is assigned.
 *  - Overdue (max 20): 20 pts when deadline < now (or status === 'overdue') and not completed.
 *  - No deadline (max 15): 15 pts when no deadline date is set.
 *  - No description (max 10): 10 pts when description is empty/whitespace.
 *  - High complexity (max 10): 10 pts for 3+ tags or complex domain tags.
 *  Completed tasks carry 0 active handover risk.
 *
 * Handover Risk Scoring (0–100, 7 mutually exclusive weighted factors — zero double-counting):
 *  Each task-level signal across active (non-completed) tasks maps to exactly one
 *  handover factor, without averaging away critical items:
 *  - Unresolved blockers (max 25): 15 pts for 1 unresolved blocker, 25 pts for 2+.
 *  - Missing ownership (max 15): 10 pts for 1 unowned active task, 15 pts for 2+.
 *  - Overdue deadlines (max 15): 10 pts for 1 overdue active task, 15 pts for 2+.
 *  - Missing deadlines (max 10): 5 pts per active task missing a deadline (capped at 10).
 *  - Complexity & context gaps (max 15): up to 10 pts for high-complexity tasks (5 pts each)
 *    plus 5 pts when 1+ active task lacks a description.
 *  - Acknowledgement (max 10): 10 pts when unacknowledged and not archived.
 *  - Next steps defined (max 10): 10 pts when no next steps are defined (unless archived).
 *
 * Every displayed handover risk flag corresponds 1-to-1 with a non-zero factor above.
 * Thresholds: 0–24 = low, 25–49 = medium, 50–74 = high, 75–100 = critical.
 */

import type { Handover, RiskFlag, RiskFlagType, RiskLevel, Task } from '../types';

// ─── Public types ─────────────────────────────────────────────────────────────

/**
 * Subset of Task fields required to compute a task risk score.
 */
export type TaskInput = Pick<
  Task,
  'id' | 'owner' | 'deadline' | 'status' | 'blockers' | 'description' | 'tags'
>;

/**
 * Subset of Handover fields required to compute a handover risk score.
 */
export type HandoverInput = Pick<
  Handover,
  'id' | 'tasks' | 'status' | 'acknowledged' | 'nextSteps'
>;

export interface ScoreFactor {
  label: string;
  weight: number;   // maximum points this factor can contribute
  value: number;    // actual points contributed
  description: string;
}

export interface WeightDoc {
  factor: string;
  weight: number;
  description: string;
}

export interface RiskEvaluation {
  score: number;
  level: RiskLevel;
  flags: RiskFlag[];
}

// ─── Canonical factor documentation ──────────────────────────────────────────

export const TASK_RISK_WEIGHT_DOCS: WeightDoc[] = [
  { factor: 'Active blockers',  weight: 25, description: 'Each unresolved blocker is a hard stop (15 pts each, max 25).'           },
  { factor: 'No owner',         weight: 20, description: 'Ownerless tasks have no one accountable if something goes wrong.'          },
  { factor: 'Overdue',          weight: 20, description: 'Past-deadline tasks compound debt and cascade risk into the next shift.'   },
  { factor: 'No deadline',      weight: 15, description: 'Without a deadline, urgency cannot be communicated in a handover.'         },
  { factor: 'High complexity',  weight: 10, description: 'Multi-system or tagged high-complexity tasks need careful handover.'       },
  { factor: 'No description',   weight: 10, description: 'Tasks without context leave the receiver with no way to act.'              },
];

export const HANDOVER_RISK_WEIGHT_DOCS: WeightDoc[] = [
  { factor: 'Unresolved blockers',        weight: 25, description: '15 pts for 1 unresolved blocker across active tasks, 25 pts for 2+.'        },
  { factor: 'Missing ownership',          weight: 15, description: '10 pts for 1 unowned active task, 15 pts for 2+.'                           },
  { factor: 'Overdue deadlines',          weight: 15, description: '10 pts for 1 overdue active task, 15 pts for 2+.'                           },
  { factor: 'Missing deadlines',          weight: 10, description: '5 pts per active task without a deadline (max 10).'                         },
  { factor: 'Complexity & context gaps',  weight: 15, description: 'Up to 10 pts for high-complexity tasks plus 5 pts for missing descriptions.' },
  { factor: 'Acknowledgement',            weight: 10, description: '10 pts when the handover has not been acknowledged by the receiver.'        },
  { factor: 'Next steps defined',         weight: 10, description: '10 pts when no follow-up next steps have been defined.'                     },
];

// ─── Internal helpers ─────────────────────────────────────────────────────────

const COMPLEX_TAGS = ['algorithm', 'migration', 'core', 'complex'];

const SEVERITY_RANK: Record<RiskLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

function isHighComplexity(task: TaskInput): boolean {
  return (
    task.tags.length >= 3 ||
    task.tags.some((t) => COMPLEX_TAGS.includes(t))
  );
}

function isTaskOverdue(task: TaskInput, now: Date): boolean {
  if (task.status === 'completed') return false;
  if (task.status === 'overdue') return true;
  return !!task.deadline && new Date(task.deadline) < now;
}

function activeBlockerCount(task: TaskInput): number {
  if (task.status === 'completed') return 0;
  const unresolved = task.blockers.filter((b) => !b.resolved).length;
  // Ensure tasks explicitly marked 'blocked' still register blocker risk even if no record is attached
  if (unresolved === 0 && task.status === 'blocked') return 1;
  return unresolved;
}

function hasDescription(task: TaskInput): boolean {
  return task.description.trim().length > 0;
}

function makeFlag(
  scopeId: string,
  type: RiskFlagType,
  message: string,
  severity: RiskLevel,
): RiskFlag {
  return { id: `rf-${scopeId}-${type}`, type, message, severity };
}

function maxSeverity(a: RiskLevel, b: RiskLevel): RiskLevel {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

// ─── Public helpers ───────────────────────────────────────────────────────────

/**
 * Maps a 0–100 score to the canonical RELAY RiskLevel.
 */
export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

// ─── Task Risk Engine ─────────────────────────────────────────────────────────

/**
 * Returns the full 6-factor breakdown for a task.
 * Factors are computed deterministically from task properties only.
 */
export function getFactorBreakdown(
  task: TaskInput,
  now: Date = new Date(),
): ScoreFactor[] {
  if (task.status === 'completed') {
    return [
      {
        label: 'Owner assigned',
        weight: 20,
        value: 0,
        description: 'Task completed — no active handover risk',
      },
      {
        label: 'Deadline set',
        weight: 15,
        value: 0,
        description: 'Task completed — no active handover risk',
      },
      {
        label: 'Overdue',
        weight: 20,
        value: 0,
        description: 'Task completed',
      },
      {
        label: 'Active blockers',
        weight: 25,
        value: 0,
        description: 'Task completed',
      },
      {
        label: 'Has description',
        weight: 10,
        value: 0,
        description: 'Task completed',
      },
      {
        label: 'Complexity',
        weight: 10,
        value: 0,
        description: 'Task completed',
      },
    ];
  }

  const blockers = activeBlockerCount(task);
  const overdue = isTaskOverdue(task, now);
  const complex = isHighComplexity(task);
  const described = hasDescription(task);

  return [
    {
      label: 'Owner assigned',
      weight: 20,
      value: task.owner ? 0 : 20,
      description: task.owner
        ? `Owned by ${task.owner.name}`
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
      value: described ? 0 : 10,
      description: described ? 'Description present' : 'Missing description',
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
 * Computes the canonical risk score, level, and flags for a task.
 */
export function computeTaskRiskScore(
  task: TaskInput,
  now: Date = new Date(),
): RiskEvaluation {
  if (task.status === 'completed') {
    return { score: 0, level: 'low', flags: [] };
  }

  const factors = getFactorBreakdown(task, now);
  const score = Math.min(100, factors.reduce((sum, f) => sum + f.value, 0));
  const level = scoreToRiskLevel(score);

  const flags: RiskFlag[] = [];

  if (!task.owner) {
    flags.push(makeFlag(task.id, 'no_owner', 'No owner assigned', 'high'));
  }
  if (!task.deadline) {
    flags.push(makeFlag(task.id, 'no_deadline', 'No deadline set', 'medium'));
  }
  if (isTaskOverdue(task, now)) {
    flags.push(makeFlag(task.id, 'overdue', 'Task is past its deadline', 'high'));
  }
  const blockers = activeBlockerCount(task);
  if (blockers > 0) {
    flags.push(
      makeFlag(
        task.id,
        'unresolved_blocker',
        `${blockers} unresolved blocker${blockers > 1 ? 's' : ''}`,
        'high',
      ),
    );
  }
  if (!hasDescription(task)) {
    flags.push(makeFlag(task.id, 'no_description', 'No description provided', 'medium'));
  }
  if (isHighComplexity(task)) {
    flags.push(
      makeFlag(
        task.id,
        'high_complexity',
        'High complexity — review carefully',
        'medium',
      ),
    );
  }

  return { score, level, flags };
}

// ─── Handover Risk Engine ─────────────────────────────────────────────────────

function formatComplexityContextDescription(
  complexCount: number,
  noDescCount: number,
): string {
  const parts: string[] = [];
  if (complexCount > 0) {
    parts.push(`${complexCount} high-complexity task${complexCount > 1 ? 's' : ''}`);
  }
  if (noDescCount > 0) {
    parts.push(`${noDescCount} task${noDescCount > 1 ? 's' : ''} missing description`);
  }
  return parts.length > 0 ? parts.join(', ') : 'No complexity or description gaps';
}

/**
 * Returns the 7-factor non-overlapping breakdown for a handover package.
 * Every task-level risk signal contributes to exactly one factor so nothing is
 * double-counted, and the sum of factor values always equals computeHandoverRiskScore().score.
 */
export function getHandoverFactorBreakdown(
  handover: HandoverInput,
  now: Date = new Date(),
): ScoreFactor[] {
  const activeTasks = handover.tasks.filter((t) => t.status !== 'completed');

  const totalBlockers = activeTasks.reduce(
    (sum, t) => sum + activeBlockerCount(t),
    0,
  );
  const blockedTasksCount = activeTasks.filter(
    (t) => activeBlockerCount(t) > 0,
  ).length;
  const unownedCount = activeTasks.filter((t) => !t.owner).length;
  const overdueCount = activeTasks.filter((t) => isTaskOverdue(t, now)).length;
  const noDeadlineCount = activeTasks.filter((t) => !t.deadline).length;
  const complexCount = activeTasks.filter((t) => isHighComplexity(t)).length;
  const noDescCount = activeTasks.filter((t) => !hasDescription(t)).length;

  const blockerPoints =
    totalBlockers === 0 ? 0 : totalBlockers === 1 ? 15 : 25;
  const ownershipPoints =
    unownedCount === 0 ? 0 : unownedCount === 1 ? 10 : 15;
  const overduePoints =
    overdueCount === 0 ? 0 : overdueCount === 1 ? 10 : 15;
  const noDeadlinePoints = Math.min(10, noDeadlineCount * 5);
  const complexityPoints = Math.min(10, complexCount * 5);
  const descriptionPoints = noDescCount > 0 ? 5 : 0;

  const isArchived = handover.status === 'archived';
  const unacknowledged = !handover.acknowledged && !isArchived;
  const missingNextSteps = !isArchived && handover.nextSteps.length === 0;

  return [
    {
      label: 'Unresolved blockers',
      weight: 25,
      value: blockerPoints,
      description:
        totalBlockers > 0
          ? `${totalBlockers} blocker${totalBlockers > 1 ? 's' : ''} across ${blockedTasksCount} task${blockedTasksCount > 1 ? 's' : ''}`
          : 'No unresolved blockers',
    },
    {
      label: 'Missing ownership',
      weight: 15,
      value: ownershipPoints,
      description:
        unownedCount > 0
          ? `${unownedCount} active task${unownedCount > 1 ? 's' : ''} without an owner`
          : 'All active tasks have owners',
    },
    {
      label: 'Overdue deadlines',
      weight: 15,
      value: overduePoints,
      description:
        overdueCount > 0
          ? `${overdueCount} overdue task${overdueCount > 1 ? 's' : ''}`
          : 'No overdue tasks',
    },
    {
      label: 'Missing deadlines',
      weight: 10,
      value: noDeadlinePoints,
      description:
        noDeadlineCount > 0
          ? `${noDeadlineCount} task${noDeadlineCount > 1 ? 's' : ''} with no deadline`
          : 'All active tasks have deadlines',
    },
    {
      label: 'Complexity & context gaps',
      weight: 15,
      value: complexityPoints + descriptionPoints,
      description: formatComplexityContextDescription(complexCount, noDescCount),
    },
    {
      label: 'Acknowledgement',
      weight: 10,
      value: unacknowledged ? 10 : 0,
      description: isArchived
        ? 'Handover archived'
        : handover.acknowledged
          ? 'Acknowledged by receiver'
          : 'Pending receiver acknowledgement',
    },
    {
      label: 'Next steps defined',
      weight: 10,
      value: missingNextSteps ? 10 : 0,
      description: isArchived
        ? 'Handover archived'
        : handover.nextSteps.length > 0
          ? `${handover.nextSteps.length} next step${handover.nextSteps.length > 1 ? 's' : ''} defined`
          : 'No next steps defined',
    },
  ];
}

function summarizeAggregatedFlag(type: RiskFlagType, count: number): string {
  const plural = count === 1 ? 'task' : 'tasks';
  switch (type) {
    case 'unresolved_blocker':
      return `${count} ${plural} ${count === 1 ? 'has' : 'have'} unresolved blockers`;
    case 'no_owner':
      return `${count} ${plural} ${count === 1 ? 'has' : 'have'} no assigned owner`;
    case 'overdue':
      return `${count} ${plural} ${count === 1 ? 'is' : 'are'} past deadline`;
    case 'no_deadline':
      return `${count} ${plural} ${count === 1 ? 'has' : 'have'} no deadline set`;
    case 'no_description':
      return `${count} ${plural} ${count === 1 ? 'lacks' : 'lack'} a description`;
    case 'high_complexity':
      return `${count} high-complexity ${plural} ${count === 1 ? 'requires' : 'require'} careful review`;
    case 'stale':
      return `${count} stale ${plural} with no recent updates`;
    case 'missing_handover':
      return `${count} ${plural} not covered in a handover`;
    case 'unacknowledged':
      return 'Handover has not been acknowledged by the receiver';
    case 'missing_next_steps':
      return 'No next steps defined for the incoming owner';
  }
}

/**
 * Computes the canonical risk score, level, and deduplicated risk flags
 * for a handover package. Every flag corresponds 1-to-1 with a non-zero
 * factor in getHandoverFactorBreakdown(), and score === sum(factors).
 */
export function computeHandoverRiskScore(
  handover: HandoverInput,
  now: Date = new Date(),
): RiskEvaluation {
  const factors = getHandoverFactorBreakdown(handover, now);
  const score = Math.min(100, factors.reduce((sum, f) => sum + f.value, 0));
  const level = scoreToRiskLevel(score);

  // Deduplicate task flags by RiskFlagType and aggregate counts & max severity
  const grouped = new Map<RiskFlagType, { count: number; severity: RiskLevel }>();

  for (const task of handover.tasks) {
    const taskEval = computeTaskRiskScore(task, now);
    for (const flag of taskEval.flags) {
      const existing = grouped.get(flag.type);
      if (existing) {
        existing.count += 1;
        existing.severity = maxSeverity(existing.severity, flag.severity);
      } else {
        grouped.set(flag.type, { count: 1, severity: flag.severity });
      }
    }
  }

  const flags: RiskFlag[] = [];
  for (const [type, info] of grouped.entries()) {
    flags.push(
      makeFlag(
        handover.id,
        type,
        summarizeAggregatedFlag(type, info.count),
        info.severity,
      ),
    );
  }

  const isArchived = handover.status === 'archived';
  if (!handover.acknowledged && !isArchived) {
    flags.push(
      makeFlag(
        handover.id,
        'unacknowledged',
        summarizeAggregatedFlag('unacknowledged', 1),
        'medium',
      ),
    );
  }
  if (!isArchived && handover.nextSteps.length === 0) {
    flags.push(
      makeFlag(
        handover.id,
        'missing_next_steps',
        summarizeAggregatedFlag('missing_next_steps', 1),
        'medium',
      ),
    );
  }

  // Order highest severity flags first for immediate visibility
  flags.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);

  return { score, level, flags };
}
