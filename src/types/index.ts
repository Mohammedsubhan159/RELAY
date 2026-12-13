// ─── Enumerations ────────────────────────────────────────────────────────────

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export type TaskStatus =
  | 'not_started'
  | 'in_progress'
  | 'blocked'
  | 'completed'
  | 'overdue';

export type HandoverStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

// ─── Core Entities ────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: string;
  team: string;
  online?: boolean;
}

export interface Team {
  id: string;
  name: string;
  members: User[];
  color: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  owner?: User;
  assignees: User[];
  deadline?: string;         // ISO date string
  createdAt: string;
  updatedAt: string;
  tags: string[];
  blockers: Blocker[];
  handoverId?: string;
  riskScore: number;         // 0–100
  riskLevel: RiskLevel;
  riskFlags: RiskFlag[];
}

export interface Blocker {
  id: string;
  description: string;
  raisedBy: User;
  raisedAt: string;
  resolved: boolean;
  resolvedAt?: string;
}

export interface RiskFlag {
  id: string;
  type: RiskFlagType;
  message: string;
  severity: RiskLevel;
}

export type RiskFlagType =
  | 'no_owner'
  | 'no_deadline'
  | 'overdue'
  | 'unresolved_blocker'
  | 'no_description'
  | 'stale'
  | 'high_complexity'
  | 'missing_handover'
  | 'unacknowledged'
  | 'missing_next_steps';

// ─── Handover ────────────────────────────────────────────────────────────────

export interface Handover {
  id: string;
  title: string;
  status: HandoverStatus;
  fromUser: User;
  toUser: User;
  team: string;
  createdAt: string;
  updatedAt: string;
  scheduledFor: string;
  tasks: Task[];
  summary: string;
  aiSummary?: string;         // populated by Bedrock — not shown as real until wired
  nextSteps: NextStep[];
  riskScore: number;
  riskLevel: RiskLevel;
  riskFlags: RiskFlag[];
  notes: string;
  acknowledged: boolean;
  acknowledgedAt?: string;
  rejectionReason?: string;
  rejectedAt?: string;
  statusHistory?: HandoverHistoryEntry[];
}

export interface NextStep {
  id: string;
  description: string;
  assignee?: User;
  dueDate?: string;
  completed: boolean;
}

export type HandoverHistoryAction =
  | 'created'
  | 'edited'
  | 'published'
  | 'acknowledged'
  | 'rejected'
  | 'reopened'
  | 'archived';

export interface HandoverHistoryEntry {
  id: string;
  action: HandoverHistoryAction;
  actor: User;
  timestamp: string;
  note?: string;
}

// ─── Persistence Models ───────────────────────────────────────────────────────

/**
 * Canonical persisted task shape. Risk score, level, and flags are never
 * persisted so they are always derived freshly by the risk engine.
 */
export type PersistedTask = Omit<Task, 'riskScore' | 'riskLevel' | 'riskFlags'>;

/**
 * Canonical persisted handover shape. Stores taskIds instead of embedded
 * Task snapshots so edits in the canonical task store always propagate.
 */
export type PersistedHandover = Omit<
  Handover,
  'tasks' | 'riskScore' | 'riskLevel' | 'riskFlags'
> & {
  taskIds: string[];
  statusHistory?: HandoverHistoryEntry[];
};

export interface RelayStoragePayload {
  version: number;
  tasks: PersistedTask[];
  handovers: PersistedHandover[];
  activity: ActivityEvent[];
  currentUserId: string;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export interface DashboardMetric {
  id: string;
  label: string;
  value: number | string;
  delta?: number;
  deltaLabel?: string;
  trend: 'up' | 'down' | 'neutral';
  format: 'number' | 'percent' | 'text';
  icon: string;
  color: string;
}

export interface ActivityEvent {
  id: string;
  type:
    | 'task_created'
    | 'task_completed'
    | 'task_blocked'
    | 'handover_created'
    | 'handover_published'
    | 'handover_approved'
    | 'handover_rejected'
    | 'handover_reopened'
    | 'handover_archived'
    | 'risk_raised'
    | 'owner_assigned'
    | 'deadline_set';
  actor: User;
  subject: string;
  timestamp: string;
  meta?: Record<string, string>;
}
