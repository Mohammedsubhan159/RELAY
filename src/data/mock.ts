/**
 * MOCK DATA — clearly labelled static data for UI development.
 * No real backend, no AI calls. Replace with Amplify backend in Phase 3+.
 *
 * Dates are relative to Date.now() so the UI stays realistic over time.
 * Risk scores are derived by computeTaskRiskScore — never hardcoded.
 */

import type {
  User, Task, Handover, ActivityEvent, DashboardMetric, NextStep,
} from '../types';
import { computeTaskRiskScore } from '../lib/riskEngine';

// ─── Date helpers ─────────────────────────────────────────────────────────────

function daysFromNow(n: number): string {
  return new Date(Date.now() + n * 86400000).toISOString();
}
function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString();
}
function hoursAgo(n: number): string {
  return new Date(Date.now() - n * 3600000).toISOString();
}

// ─── Users ───────────────────────────────────────────────────────────────────

export const MOCK_USERS: User[] = [
  {
    id: 'u1',
    name: 'Sarah Chen',
    email: 'sarah.chen@relay.dev',
    role: 'Engineering Lead',
    team: 'Platform',
    online: true,
    avatar: 'SC',
  },
  {
    id: 'u2',
    name: 'Marcus Webb',
    email: 'marcus.webb@relay.dev',
    role: 'Senior Engineer',
    team: 'Platform',
    online: false,
    avatar: 'MW',
  },
  {
    id: 'u3',
    name: 'Priya Nair',
    email: 'priya.nair@relay.dev',
    role: 'Product Manager',
    team: 'Product',
    online: true,
    avatar: 'PN',
  },
  {
    id: 'u4',
    name: 'Jordan Okafor',
    email: 'jordan.okafor@relay.dev',
    role: 'Backend Engineer',
    team: 'Platform',
    online: true,
    avatar: 'JO',
  },
  {
    id: 'u5',
    name: 'Lena Fischer',
    email: 'lena.fischer@relay.dev',
    role: 'QA Engineer',
    team: 'Quality',
    online: false,
    avatar: 'LF',
  },
  {
    id: 'u6',
    name: 'Dev Kumar',
    email: 'dev.kumar@relay.dev',
    role: 'DevOps Engineer',
    team: 'Infrastructure',
    online: true,
    avatar: 'DK',
  },
];

// ─── Tasks — built in two phases ─────────────────────────────────────────────
// Phase 1: base data without riskScore / riskLevel / riskFlags
// Phase 2: map through computeTaskRiskScore to add those fields

type TaskBase = Omit<Task, 'riskScore' | 'riskLevel' | 'riskFlags'>;

const BASE_TASKS: TaskBase[] = [
  {
    id: 't1',
    title: 'Migrate auth service to Cognito',
    description:
      'Replace legacy JWT handling with Amazon Cognito user pools. Requires schema changes and frontend token refresh updates.',
    status: 'in_progress',
    priority: 'urgent',
    owner: MOCK_USERS[0],
    assignees: [MOCK_USERS[0], MOCK_USERS[3]],
    deadline: daysFromNow(3),
    createdAt: daysAgo(15),
    updatedAt: daysAgo(1),
    tags: ['auth', 'backend', 'migration'],
    blockers: [
      {
        id: 'b1',
        description: 'IAM role permissions not approved by security team yet.',
        raisedBy: MOCK_USERS[3],
        raisedAt: daysAgo(3),
        resolved: false,
      },
    ],
  },
  {
    id: 't2',
    title: 'Design system token audit',
    description:
      'Audit and consolidate colour, spacing and typography tokens across all product surfaces.',
    status: 'not_started',
    priority: 'medium',
    owner: undefined,
    assignees: [],
    deadline: undefined,
    createdAt: daysAgo(6),
    updatedAt: daysAgo(6),
    tags: ['design', 'frontend'],
    blockers: [],
  },
  {
    id: 't3',
    title: 'Write integration tests for payments flow',
    description:
      'Cover checkout, refund and webhook retry paths with Vitest integration tests.',
    status: 'blocked',
    priority: 'high',
    owner: MOCK_USERS[4],
    assignees: [MOCK_USERS[4]],
    deadline: daysFromNow(5),
    createdAt: daysAgo(11),
    updatedAt: daysAgo(1),
    tags: ['testing', 'payments'],
    blockers: [
      {
        id: 'b2',
        description: 'Payments staging environment is down — DevOps investigating.',
        raisedBy: MOCK_USERS[4],
        raisedAt: daysAgo(1),
        resolved: false,
      },
    ],
  },
  {
    id: 't4',
    title: 'Set up CloudWatch dashboard',
    description:
      'Create a CloudWatch dashboard covering API latency, error rates, and Lambda cold starts.',
    status: 'in_progress',
    priority: 'medium',
    owner: MOCK_USERS[5],
    assignees: [MOCK_USERS[5]],
    deadline: daysFromNow(10),
    createdAt: daysAgo(8),
    updatedAt: daysAgo(1),
    tags: ['infra', 'observability'],
    blockers: [],
  },
  {
    id: 't5',
    title: 'Handover risk scoring algorithm',
    description:
      'Implement the core risk scoring engine: weight missing owners, deadlines, blockers and stale tasks.',
    status: 'in_progress',
    priority: 'urgent',
    owner: MOCK_USERS[1],
    assignees: [MOCK_USERS[1], MOCK_USERS[0]],
    deadline: daysFromNow(7),
    createdAt: daysAgo(7),
    updatedAt: daysAgo(0),
    tags: ['core', 'algorithm'],
    blockers: [],
  },
  {
    id: 't6',
    title: 'Q3 roadmap sign-off',
    description: 'Finalise the Q3 roadmap with stakeholders and publish to Confluence.',
    status: 'completed',
    priority: 'high',
    owner: MOCK_USERS[2],
    assignees: [MOCK_USERS[2]],
    deadline: daysAgo(3),
    createdAt: daysAgo(15),
    updatedAt: daysAgo(1),
    tags: ['planning'],
    blockers: [],
  },
  {
    id: 't7',
    title: 'API rate limiting implementation',
    description: 'Add per-tenant rate limiting at the API gateway layer.',
    status: 'not_started',
    priority: 'high',
    owner: MOCK_USERS[3],
    assignees: [MOCK_USERS[3]],
    deadline: daysFromNow(16),
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
    tags: ['backend', 'security'],
    blockers: [],
  },
];

export const MOCK_TASKS: Task[] = BASE_TASKS.map((t) => {
  const { score, level, flags } = computeTaskRiskScore(t);
  return { ...t, riskScore: score, riskLevel: level, riskFlags: flags };
});

// ─── Next Steps ───────────────────────────────────────────────────────────────

const MOCK_NEXT_STEPS: NextStep[] = [
  {
    id: 'ns1',
    description: 'Obtain IAM role approval from security team (blocker for t1)',
    assignee: MOCK_USERS[0],
    dueDate: daysFromNow(2),
    completed: false,
  },
  {
    id: 'ns2',
    description: 'Assign owner to design system token audit task',
    assignee: MOCK_USERS[2],
    dueDate: daysFromNow(3),
    completed: false,
  },
  {
    id: 'ns3',
    description: 'Confirm staging environment ETA with DevOps',
    assignee: MOCK_USERS[5],
    dueDate: daysFromNow(2),
    completed: false,
  },
  {
    id: 'ns4',
    description: 'Review auth migration PR and approve or request changes',
    assignee: MOCK_USERS[1],
    dueDate: daysFromNow(4),
    completed: false,
  },
];

// ─── Handovers ────────────────────────────────────────────────────────────────

export const MOCK_HANDOVERS: Handover[] = [
  {
    id: 'h1',
    title: 'Platform Team — End of Sprint 14',
    status: 'pending_review',
    fromUser: MOCK_USERS[0],
    toUser: MOCK_USERS[1],
    team: 'Platform',
    createdAt: daysAgo(1),
    updatedAt: hoursAgo(6),
    scheduledFor: daysFromNow(1),
    tasks: [MOCK_TASKS[0], MOCK_TASKS[1], MOCK_TASKS[2], MOCK_TASKS[4]],
    summary:
      'Auth migration is in progress but blocked on IAM approvals. Design token audit has no owner and needs immediate assignment. Payments testing is blocked by a staging environment outage.',
    nextSteps: MOCK_NEXT_STEPS,
    riskScore: 74,
    riskLevel: 'high',
    riskFlags: [
      {
        id: 'hrf1',
        type: 'unresolved_blocker',
        message: '2 tasks have unresolved blockers',
        severity: 'high',
      },
      {
        id: 'hrf2',
        type: 'no_owner',
        message: '1 task has no assigned owner',
        severity: 'high',
      },
      {
        id: 'hrf3',
        type: 'missing_handover',
        message: 'Auth task deadline in 3 days',
        severity: 'high',
      },
      {
        id: 'hrf4',
        type: 'high_complexity',
        message: 'Risk scoring algorithm untested',
        severity: 'medium',
      },
    ],
    notes:
      'Marcus — please prioritise unblocking the IAM approval before EOD Thursday. The auth migration is on the critical path for the Q3 release.',
    acknowledged: false,
  },
  {
    id: 'h2',
    title: 'Infrastructure Shift Change — Week 29',
    status: 'approved',
    fromUser: MOCK_USERS[5],
    toUser: MOCK_USERS[3],
    team: 'Infrastructure',
    createdAt: daysAgo(3),
    updatedAt: daysAgo(2),
    scheduledFor: daysAgo(2),
    tasks: [MOCK_TASKS[3], MOCK_TASKS[6]],
    summary:
      'CloudWatch dashboard 60% complete, rate limiting task newly created. No blockers. All systems nominal.',
    nextSteps: [
      {
        id: 'ns5',
        description: 'Complete CloudWatch dashboard widgets for Lambda metrics',
        assignee: MOCK_USERS[3],
        dueDate: daysFromNow(5),
        completed: false,
      },
    ],
    riskScore: 18,
    riskLevel: 'low',
    riskFlags: [],
    notes: '',
    acknowledged: true,
    acknowledgedAt: daysAgo(2),
  },
  {
    id: 'h3',
    title: 'Product Sign-off — Q3 Roadmap',
    status: 'archived',
    fromUser: MOCK_USERS[2],
    toUser: MOCK_USERS[0],
    team: 'Product',
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
    scheduledFor: daysAgo(2),
    tasks: [MOCK_TASKS[5]],
    summary: 'Q3 roadmap finalised and signed off by all stakeholders. Published to Confluence.',
    nextSteps: [],
    riskScore: 5,
    riskLevel: 'low',
    riskFlags: [],
    notes: '',
    acknowledged: true,
    acknowledgedAt: daysAgo(2),
  },
];

// ─── Activity Feed ────────────────────────────────────────────────────────────

export const MOCK_ACTIVITY: ActivityEvent[] = [
  {
    id: 'a1',
    type: 'handover_created',
    actor: MOCK_USERS[0],
    subject: 'Platform Team — End of Sprint 14',
    timestamp: hoursAgo(2),
  },
  {
    id: 'a2',
    type: 'risk_raised',
    actor: MOCK_USERS[3],
    subject: 'Migrate auth service to Cognito',
    timestamp: hoursAgo(3),
    meta: { flag: 'IAM role approval blocker raised' },
  },
  {
    id: 'a3',
    type: 'task_blocked',
    actor: MOCK_USERS[4],
    subject: 'Write integration tests for payments flow',
    timestamp: hoursAgo(23),
  },
  {
    id: 'a4',
    type: 'handover_approved',
    actor: MOCK_USERS[3],
    subject: 'Infrastructure Shift Change — Week 29',
    timestamp: daysAgo(1),
  },
  {
    id: 'a5',
    type: 'task_completed',
    actor: MOCK_USERS[2],
    subject: 'Q3 roadmap sign-off',
    timestamp: daysAgo(1),
  },
  {
    id: 'a6',
    type: 'owner_assigned',
    actor: MOCK_USERS[2],
    subject: 'API rate limiting implementation',
    timestamp: daysAgo(2),
  },
  {
    id: 'a7',
    type: 'task_created',
    actor: MOCK_USERS[1],
    subject: 'Handover risk scoring algorithm',
    timestamp: daysAgo(3),
  },
];

// ─── Dashboard Metrics ────────────────────────────────────────────────────────

const avgRiskScore = Math.round(
  MOCK_TASKS.reduce((s, t) => s + t.riskScore, 0) / MOCK_TASKS.length,
);

export const MOCK_METRICS: DashboardMetric[] = [
  {
    id: 'm1',
    label: 'Active Tasks',
    value: 7,
    delta: 2,
    deltaLabel: 'since last sprint',
    trend: 'up',
    format: 'number',
    icon: 'CheckSquare',
    color: 'brand',
  },
  {
    id: 'm2',
    label: 'At-Risk Tasks',
    value: 3,
    delta: 1,
    deltaLabel: 'since yesterday',
    trend: 'up',
    format: 'number',
    icon: 'AlertTriangle',
    color: 'red',
  },
  {
    id: 'm3',
    label: 'Open Blockers',
    value: 2,
    delta: -1,
    deltaLabel: 'since yesterday',
    trend: 'down',
    format: 'number',
    icon: 'ShieldAlert',
    color: 'amber',
  },
  {
    id: 'm4',
    label: 'Pending Handovers',
    value: 1,
    delta: 0,
    deltaLabel: 'no change',
    trend: 'neutral',
    format: 'number',
    icon: 'ArrowRightLeft',
    color: 'brand',
  },
  {
    id: 'm5',
    label: 'Avg Risk Score',
    value: avgRiskScore,
    delta: -6,
    deltaLabel: 'since last sprint',
    trend: 'down',
    format: 'number',
    icon: 'TrendingDown',
    color: 'green',
  },
  {
    id: 'm6',
    label: 'Team Coverage',
    value: '83%',
    delta: 5,
    deltaLabel: 'since last sprint',
    trend: 'up',
    format: 'percent',
    icon: 'Users',
    color: 'brand',
  },
];
