import type {
  ActivityEvent,
  HandoverHistoryAction,
  HandoverHistoryEntry,
  NextStep,
  PersistedHandover,
  User,
} from '../types';

export interface HandoverDraftInput {
  title: string;
  toUser?: User;
  team?: string;
  summary: string;
  notes: string;
  scheduledFor?: string;
  taskIds: string[];
  nextSteps?: NextStep[];
}

export interface HandoverValidationResult {
  valid: boolean;
  errors: {
    title?: string;
    receiver?: string;
    summary?: string;
    tasks?: string;
  };
}

export type HandoverActionResult =
  | {
      ok: true;
      handover: PersistedHandover;
      activityEvent?: ActivityEvent;
    }
  | {
      ok: false;
      error: string;
    };

export interface NextStepInput {
  description: string;
  assignee?: User;
  dueDate?: string;
}

function makeId(prefix: string, now: Date): string {
  return `${prefix}-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeHistoryEntry(
  action: HandoverHistoryAction,
  actor: User,
  nowIso: string,
  note?: string,
): HandoverHistoryEntry {
  return {
    id: makeId('hh', new Date(nowIso)),
    action,
    actor,
    timestamp: nowIso,
    ...(note ? { note } : {}),
  };
}

function makeActivityEvent(
  type: ActivityEvent['type'],
  actor: User,
  subject: string,
  nowIso: string,
  meta?: Record<string, string>,
): ActivityEvent {
  return {
    id: makeId('a', new Date(nowIso)),
    type,
    actor,
    subject,
    timestamp: nowIso,
    ...(meta ? { meta } : {}),
  };
}

function dedupeIds(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

// ─── Validation Helpers ───────────────────────────────────────────────────────

export function validateHandoverDraftInput(
  input: { title: string; toUser?: User },
  fromUser: User,
): HandoverValidationResult {
  const errors: HandoverValidationResult['errors'] = {};

  if (!input.title.trim()) {
    errors.title = 'Handover title is required.';
  }

  if (!input.toUser) {
    errors.receiver = 'Please select a receiver.';
  } else if (input.toUser.id === fromUser.id) {
    errors.receiver = 'Receiver must be different from the sender.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateHandoverForPublish(
  handover: Pick<PersistedHandover, 'title' | 'fromUser' | 'toUser' | 'summary' | 'taskIds'>,
): HandoverValidationResult {
  const base = validateHandoverDraftInput(
    { title: handover.title, toUser: handover.toUser },
    handover.fromUser,
  );
  const errors = { ...base.errors };

  if (!handover.summary.trim()) {
    errors.summary = 'Handover summary is required before publishing.';
  }

  if (handover.taskIds.length === 0) {
    errors.tasks = 'Attach at least one task before publishing.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateRejectionReason(reason: string): string | null {
  if (!reason.trim()) {
    return 'A rejection reason is required.';
  }
  return null;
}

export function validateNextStepDescription(description: string): string | null {
  if (!description.trim()) {
    return 'Next step description is required.';
  }
  return null;
}

// ─── Lifecycle State Machine ──────────────────────────────────────────────────

/**
 * Creates a new handover draft. Does not embed Task objects; links via taskIds.
 */
export function createHandoverDraft(
  input: HandoverDraftInput,
  fromUser: User,
  now: Date = new Date(),
): HandoverActionResult {
  const validation = validateHandoverDraftInput(
    { title: input.title, toUser: input.toUser },
    fromUser,
  );
  if (!validation.valid) {
    const firstError =
      validation.errors.title ?? validation.errors.receiver ?? 'Invalid handover draft.';
    return { ok: false, error: firstError };
  }

  const nowIso = now.toISOString();
  const toUser = input.toUser!;
  const title = input.title.trim();
  const handoverId = makeId('h', now);

  const handover: PersistedHandover = {
    id: handoverId,
    title,
    status: 'draft',
    fromUser,
    toUser,
    team: input.team?.trim() || fromUser.team,
    createdAt: nowIso,
    updatedAt: nowIso,
    scheduledFor: input.scheduledFor?.trim() || nowIso,
    taskIds: dedupeIds(input.taskIds),
    summary: input.summary.trim(),
    nextSteps: input.nextSteps ?? [],
    notes: input.notes.trim(),
    acknowledged: false,
    statusHistory: [makeHistoryEntry('created', fromUser, nowIso)],
  };

  return {
    ok: true,
    handover,
    activityEvent: makeActivityEvent('handover_created', fromUser, title, nowIso, {
      handoverId,
    }),
  };
}

/**
 * Updates editable fields on a draft or rejected handover while preserving identity,
 * ownership history, and canonical taskIds linking.
 */
export function editHandoverDraft(
  prev: PersistedHandover,
  patch: Partial<HandoverDraftInput>,
  actor: User,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'draft' && prev.status !== 'rejected') {
    return {
      ok: false,
      error: 'Only draft or rejected handovers can be edited.',
    };
  }

  const nextTitle = patch.title !== undefined ? patch.title : prev.title;
  const nextReceiver = patch.toUser !== undefined ? patch.toUser : prev.toUser;

  const validation = validateHandoverDraftInput(
    { title: nextTitle, toUser: nextReceiver },
    prev.fromUser,
  );
  if (!validation.valid) {
    const firstError =
      validation.errors.title ?? validation.errors.receiver ?? 'Invalid handover edits.';
    return { ok: false, error: firstError };
  }

  const nowIso = now.toISOString();
  const updated: PersistedHandover = {
    ...prev,
    id: prev.id,
    createdAt: prev.createdAt,
    fromUser: prev.fromUser,
    status: prev.status,
    title: nextTitle.trim(),
    toUser: nextReceiver,
    team: patch.team !== undefined ? patch.team.trim() || prev.team : prev.team,
    scheduledFor:
      patch.scheduledFor !== undefined
        ? patch.scheduledFor.trim() || prev.scheduledFor
        : prev.scheduledFor,
    summary: patch.summary !== undefined ? patch.summary.trim() : prev.summary,
    notes: patch.notes !== undefined ? patch.notes.trim() : prev.notes,
    taskIds: patch.taskIds !== undefined ? dedupeIds(patch.taskIds) : prev.taskIds,
    nextSteps: patch.nextSteps !== undefined ? patch.nextSteps : prev.nextSteps,
    updatedAt: nowIso,
    statusHistory: [
      ...(prev.statusHistory ?? []),
      makeHistoryEntry('edited', actor, nowIso),
    ],
  };

  return { ok: true, handover: updated };
}

export function addTaskIdToHandover(
  prev: PersistedHandover,
  taskId: string,
  actor: User,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'draft' && prev.status !== 'rejected') {
    return {
      ok: false,
      error: 'Tasks can only be added to draft or rejected handovers.',
    };
  }
  if (!taskId.trim()) {
    return { ok: false, error: 'Task ID is required.' };
  }
  if (prev.taskIds.includes(taskId)) {
    return { ok: true, handover: prev };
  }
  return editHandoverDraft(prev, { taskIds: [...prev.taskIds, taskId] }, actor, now);
}

export function removeTaskIdFromHandover(
  prev: PersistedHandover,
  taskId: string,
  actor: User,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'draft' && prev.status !== 'rejected') {
    return {
      ok: false,
      error: 'Tasks can only be removed from draft or rejected handovers.',
    };
  }
  if (!prev.taskIds.includes(taskId)) {
    return { ok: true, handover: prev };
  }
  return editHandoverDraft(
    prev,
    { taskIds: prev.taskIds.filter((id) => id !== taskId) },
    actor,
    now,
  );
}

/**
 * Transitions a draft or rejected handover to `pending_review`.
 */
export function publishHandover(
  prev: PersistedHandover,
  actor: User,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'draft' && prev.status !== 'rejected') {
    return {
      ok: false,
      error: 'Only draft or rejected handovers can be published.',
    };
  }

  const validation = validateHandoverForPublish(prev);
  if (!validation.valid) {
    const firstError =
      validation.errors.title ??
      validation.errors.receiver ??
      validation.errors.summary ??
      validation.errors.tasks ??
      'Handover is incomplete for publishing.';
    return { ok: false, error: firstError };
  }

  const nowIso = now.toISOString();
  const published: PersistedHandover = {
    ...prev,
    status: 'pending_review',
    acknowledged: false,
    acknowledgedAt: undefined,
    rejectionReason: undefined,
    rejectedAt: undefined,
    updatedAt: nowIso,
    statusHistory: [
      ...(prev.statusHistory ?? []),
      makeHistoryEntry('published', actor, nowIso),
    ],
  };

  return {
    ok: true,
    handover: published,
    activityEvent: makeActivityEvent('handover_published', actor, prev.title, nowIso, {
      handoverId: prev.id,
    }),
  };
}

/**
 * Transitions a `pending_review` handover to `approved`.
 * Strictly enforces actor.id === handover.toUser.id.
 */
export function acknowledgeHandover(
  prev: PersistedHandover,
  actor: User,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'pending_review') {
    return {
      ok: false,
      error: 'Only handovers pending review can be acknowledged.',
    };
  }

  if (actor.id !== prev.toUser.id) {
    return {
      ok: false,
      error: `Only the assigned receiver (${prev.toUser.name}) can acknowledge this handover.`,
    };
  }

  const nowIso = now.toISOString();
  const approved: PersistedHandover = {
    ...prev,
    status: 'approved',
    acknowledged: true,
    acknowledgedAt: nowIso,
    rejectionReason: undefined,
    rejectedAt: undefined,
    updatedAt: nowIso,
    statusHistory: [
      ...(prev.statusHistory ?? []),
      makeHistoryEntry('acknowledged', actor, nowIso),
    ],
  };

  return {
    ok: true,
    handover: approved,
    activityEvent: makeActivityEvent('handover_approved', actor, prev.title, nowIso, {
      handoverId: prev.id,
    }),
  };
}

/**
 * Transitions a `pending_review` handover to `rejected` with a mandatory reason.
 * Strictly enforces actor.id === handover.toUser.id.
 */
export function rejectHandover(
  prev: PersistedHandover,
  actor: User,
  reason: string,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'pending_review') {
    return {
      ok: false,
      error: 'Only handovers pending review can be rejected.',
    };
  }

  if (actor.id !== prev.toUser.id) {
    return {
      ok: false,
      error: `Only the assigned receiver (${prev.toUser.name}) can reject this handover.`,
    };
  }

  const reasonErr = validateRejectionReason(reason);
  if (reasonErr) {
    return { ok: false, error: reasonErr };
  }

  const nowIso = now.toISOString();
  const cleanReason = reason.trim();

  const rejected: PersistedHandover = {
    ...prev,
    status: 'rejected',
    acknowledged: false,
    acknowledgedAt: undefined,
    rejectionReason: cleanReason,
    rejectedAt: nowIso,
    updatedAt: nowIso,
    statusHistory: [
      ...(prev.statusHistory ?? []),
      makeHistoryEntry('rejected', actor, nowIso, cleanReason),
    ],
  };

  return {
    ok: true,
    handover: rejected,
    activityEvent: makeActivityEvent('handover_rejected', actor, prev.title, nowIso, {
      handoverId: prev.id,
      flag: cleanReason,
    }),
  };
}

/**
 * Reopens a `rejected` handover back to `draft` while preserving the rejection
 * feedback until republished.
 */
export function reopenHandover(
  prev: PersistedHandover,
  actor: User,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'rejected') {
    return {
      ok: false,
      error: 'Only rejected handovers can be reopened as a draft.',
    };
  }

  const nowIso = now.toISOString();
  const reopened: PersistedHandover = {
    ...prev,
    status: 'draft',
    acknowledged: false,
    acknowledgedAt: undefined,
    updatedAt: nowIso,
    statusHistory: [
      ...(prev.statusHistory ?? []),
      makeHistoryEntry('reopened', actor, nowIso),
    ],
  };

  return {
    ok: true,
    handover: reopened,
    activityEvent: makeActivityEvent('handover_reopened', actor, prev.title, nowIso, {
      handoverId: prev.id,
    }),
  };
}

/**
 * Archives an `approved` handover.
 */
export function archiveHandover(
  prev: PersistedHandover,
  actor: User,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status !== 'approved') {
    return {
      ok: false,
      error: 'Only approved handovers can be archived.',
    };
  }

  const nowIso = now.toISOString();
  const archived: PersistedHandover = {
    ...prev,
    status: 'archived',
    updatedAt: nowIso,
    statusHistory: [
      ...(prev.statusHistory ?? []),
      makeHistoryEntry('archived', actor, nowIso),
    ],
  };

  return {
    ok: true,
    handover: archived,
    activityEvent: makeActivityEvent('handover_archived', actor, prev.title, nowIso, {
      handoverId: prev.id,
    }),
  };
}

// ─── Next Steps Management ────────────────────────────────────────────────────

export function addNextStepToHandover(
  prev: PersistedHandover,
  input: NextStepInput,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status === 'archived') {
    return { ok: false, error: 'Archived handovers cannot be modified.' };
  }

  const descError = validateNextStepDescription(input.description);
  if (descError) {
    return { ok: false, error: descError };
  }

  const nowIso = now.toISOString();
  const newStep: NextStep = {
    id: makeId('ns', now),
    description: input.description.trim(),
    assignee: input.assignee,
    dueDate: input.dueDate?.trim() || undefined,
    completed: false,
  };

  return {
    ok: true,
    handover: {
      ...prev,
      nextSteps: [...prev.nextSteps, newStep],
      updatedAt: nowIso,
    },
  };
}

export function toggleNextStepOnHandover(
  prev: PersistedHandover,
  stepId: string,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status === 'archived') {
    return { ok: false, error: 'Archived handovers cannot be modified.' };
  }

  const exists = prev.nextSteps.some((s) => s.id === stepId);
  if (!exists) {
    return { ok: false, error: 'Next step not found.' };
  }

  return {
    ok: true,
    handover: {
      ...prev,
      nextSteps: prev.nextSteps.map((s) =>
        s.id === stepId ? { ...s, completed: !s.completed } : s,
      ),
      updatedAt: now.toISOString(),
    },
  };
}

export function removeNextStepFromHandover(
  prev: PersistedHandover,
  stepId: string,
  now: Date = new Date(),
): HandoverActionResult {
  if (prev.status === 'archived') {
    return { ok: false, error: 'Archived handovers cannot be modified.' };
  }

  const exists = prev.nextSteps.some((s) => s.id === stepId);
  if (!exists) {
    return { ok: false, error: 'Next step not found.' };
  }

  return {
    ok: true,
    handover: {
      ...prev,
      nextSteps: prev.nextSteps.filter((s) => s.id !== stepId),
      updatedAt: now.toISOString(),
    },
  };
}

// ─── Activity Deduplication ───────────────────────────────────────────────────

/**
 * Deduplicates only genuinely consecutive duplicate events for the same
 * handover, transition type, actor, and metadata within the guard window.
 * Intervening transitions (e.g. rejected -> reopened -> republished -> rejected)
 * are never suppressed.
 */
export function isDuplicateActivityEvent(
  existing: ActivityEvent[],
  candidate: ActivityEvent,
  windowMs: number = 5000,
): boolean {
  if (existing.length === 0) return false;
  const latest = existing[0];

  if (
    latest.type !== candidate.type ||
    latest.actor.id !== candidate.actor.id ||
    latest.subject !== candidate.subject ||
    (latest.meta?.handoverId ?? '') !== (candidate.meta?.handoverId ?? '') ||
    (latest.meta?.flag ?? '') !== (candidate.meta?.flag ?? '')
  ) {
    return false;
  }

  const latestTime = new Date(latest.timestamp).getTime();
  const candidateTime = new Date(candidate.timestamp).getTime();
  return Math.abs(candidateTime - latestTime) <= windowMs;
}

export function prependUniqueActivity(
  existing: ActivityEvent[],
  candidate: ActivityEvent,
  windowMs: number = 5000,
): ActivityEvent[] {
  if (isDuplicateActivityEvent(existing, candidate, windowMs)) {
    return existing;
  }
  return [candidate, ...existing];
}
