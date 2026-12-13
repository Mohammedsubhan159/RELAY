import type {
  ActivityEvent,
  Handover,
  PersistedHandover,
  Task,
  User,
} from '../types';
import {
  acknowledgeHandover,
  addNextStepToHandover,
  addTaskIdToHandover,
  archiveHandover,
  createHandoverDraft,
  editHandoverDraft,
  prependUniqueActivity,
  publishHandover,
  rejectHandover,
  removeNextStepFromHandover,
  removeTaskIdFromHandover,
  reopenHandover,
  toggleNextStepOnHandover,
} from './handoverActions';
import type {
  HandoverActionResult,
  HandoverDraftInput,
  NextStepInput,
} from './handoverActions';
import { hydrateHandovers } from './storage';

export interface HandoverCoordinatorState {
  handovers: PersistedHandover[];
  activity: ActivityEvent[];
  tasks: Task[];
}

export type HandoverContextResult =
  | {
      ok: true;
      handover: Handover;
    }
  | {
      ok: false;
      error: string;
    };

export type HandoverCoordinatorResult =
  | {
      ok: true;
      handover: Handover;
      nextHandovers: PersistedHandover[];
      nextActivity: ActivityEvent[];
    }
  | {
      ok: false;
      error: string;
    };

function finalizeTransition(
  state: HandoverCoordinatorState,
  nextHandovers: PersistedHandover[],
  updatedRecord: PersistedHandover,
  activityEvent: ActivityEvent | undefined,
  now: Date,
): HandoverCoordinatorResult {
  const nextActivity = activityEvent
    ? prependUniqueActivity(state.activity, activityEvent)
    : state.activity;

  const hydrated = hydrateHandovers([updatedRecord], state.tasks, now)[0];

  return {
    ok: true,
    handover: hydrated,
    nextHandovers,
    nextActivity,
  };
}

/**
 * Atomically creates a new handover draft and derives both the updated
 * handovers list and activity list without mutating inputs on failure.
 */
export function runCreateHandoverTransition(
  state: HandoverCoordinatorState,
  input: HandoverDraftInput,
  fromUser: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  const res = createHandoverDraft(input, fromUser, now);
  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  const nextHandovers = [res.handover, ...state.handovers];
  return finalizeTransition(
    state,
    nextHandovers,
    res.handover,
    res.activityEvent,
    now,
  );
}

/**
 * Atomically executes a targeted handover lifecycle transition and derives both
 * the updated handovers list and activity list. Invalid transitions or missing
 * handover IDs return `{ ok: false, error }` without producing updated arrays.
 */
export function runTargetedHandoverTransition(
  state: HandoverCoordinatorState,
  handoverId: string,
  transition: (prev: PersistedHandover) => HandoverActionResult,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  const prev = state.handovers.find((h) => h.id === handoverId);
  if (!prev) {
    return { ok: false, error: 'Handover not found.' };
  }

  const res = transition(prev);
  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  const nextHandovers = state.handovers.map((h) =>
    h.id === handoverId ? res.handover : h,
  );

  return finalizeTransition(
    state,
    nextHandovers,
    res.handover,
    res.activityEvent,
    now,
  );
}

// ─── Named Coordinator Actions ────────────────────────────────────────────────

export function coordinateEditHandover(
  state: HandoverCoordinatorState,
  id: string,
  patch: Partial<HandoverDraftInput>,
  actor: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => editHandoverDraft(prev, patch, actor, now),
    now,
  );
}

export function coordinateAddTaskToHandover(
  state: HandoverCoordinatorState,
  id: string,
  taskId: string,
  actor: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => addTaskIdToHandover(prev, taskId, actor, now),
    now,
  );
}

export function coordinateRemoveTaskFromHandover(
  state: HandoverCoordinatorState,
  id: string,
  taskId: string,
  actor: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => removeTaskIdFromHandover(prev, taskId, actor, now),
    now,
  );
}

export function coordinatePublishHandover(
  state: HandoverCoordinatorState,
  id: string,
  actor: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => publishHandover(prev, actor, now),
    now,
  );
}

export function coordinateAcknowledgeHandover(
  state: HandoverCoordinatorState,
  id: string,
  actor: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => acknowledgeHandover(prev, actor, now),
    now,
  );
}

export function coordinateRejectHandover(
  state: HandoverCoordinatorState,
  id: string,
  actor: User,
  reason: string,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => rejectHandover(prev, actor, reason, now),
    now,
  );
}

export function coordinateReopenHandover(
  state: HandoverCoordinatorState,
  id: string,
  actor: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => reopenHandover(prev, actor, now),
    now,
  );
}

export function coordinateArchiveHandover(
  state: HandoverCoordinatorState,
  id: string,
  actor: User,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => archiveHandover(prev, actor, now),
    now,
  );
}

export function coordinateAddNextStep(
  state: HandoverCoordinatorState,
  id: string,
  input: NextStepInput,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => addNextStepToHandover(prev, input, now),
    now,
  );
}

export function coordinateToggleNextStep(
  state: HandoverCoordinatorState,
  id: string,
  stepId: string,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => toggleNextStepOnHandover(prev, stepId, now),
    now,
  );
}

export function coordinateRemoveNextStep(
  state: HandoverCoordinatorState,
  id: string,
  stepId: string,
  now: Date = new Date(),
): HandoverCoordinatorResult {
  return runTargetedHandoverTransition(
    state,
    id,
    (prev) => removeNextStepFromHandover(prev, stepId, now),
    now,
  );
}
