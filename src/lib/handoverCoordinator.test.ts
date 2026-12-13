import { describe, expect, it } from 'vitest';
import {
  coordinateAcknowledgeHandover,
  coordinateAddNextStep,
  coordinateAddTaskToHandover,
  coordinateArchiveHandover,
  coordinateEditHandover,
  coordinatePublishHandover,
  coordinateRejectHandover,
  coordinateRemoveNextStep,
  coordinateRemoveTaskFromHandover,
  coordinateReopenHandover,
  coordinateToggleNextStep,
  runCreateHandoverTransition,
} from './handoverCoordinator';
import type {
  HandoverCoordinatorResult,
  HandoverCoordinatorState,
} from './handoverCoordinator';
import {
  hydrateHandovers,
  hydrateTasks,
  loadRelayState,
  saveRelayState,
} from './storage';
import type { StorageLike } from './storage';
import { toggleBlockerResolvedOnTask } from './taskActions';
import { MOCK_USERS } from '../data/mock';
import type { RelayStoragePayload } from '../types';

const SENDER = MOCK_USERS[0];
const RECEIVER = MOCK_USERS[1];
const OTHER = MOCK_USERS[2];

function createSpyStorage(): StorageLike & { writes: number } {
  const map = new Map<string, string>();
  return {
    writes: 0,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
      // Track exact number of storage writes to assert atomic single-write persistence
      (storageRef as { writes: number }).writes += 1;
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

let storageRef: { writes: number } = { writes: 0 };

/**
 * Simulates the atomic RelayProviders + HandoverContext + ActivityContext ref-backed pipeline.
 */
function createAtomicTestHarness() {
  const storage = createSpyStorage();
  storageRef = storage;
  const initial = loadRelayState(storage).state;
  storage.writes = 0; // exclude initial seed write

  let payload: RelayStoragePayload = { ...initial };
  let tasks = hydrateTasks(payload.tasks);

  function snapshot(): HandoverCoordinatorState {
    return {
      handovers: payload.handovers,
      activity: payload.activity,
      tasks,
    };
  }

  function apply(res: HandoverCoordinatorResult) {
    if (!res.ok) return res;
    const nextPayload: RelayStoragePayload = {
      ...payload,
      handovers: res.nextHandovers,
      activity: res.nextActivity,
    };
    const saveRes = saveRelayState(nextPayload, storage);
    expect(saveRes.ok).toBe(true);
    payload = nextPayload;
    return res;
  }

  function mutateTask(taskId: string, fn: (t: RelayStoragePayload['tasks'][number]) => RelayStoragePayload['tasks'][number]) {
    const nextTasks = payload.tasks.map((t) => (t.id === taskId ? fn(t) : t));
    payload = { ...payload, tasks: nextTasks };
    tasks = hydrateTasks(nextTasks);
    saveRelayState(payload, storage);
  }

  return {
    storage,
    getPayload: () => payload,
    getTasks: () => tasks,
    getHydratedHandovers: () => hydrateHandovers(payload.handovers, tasks),
    snapshot,
    apply,
    mutateTask,
  };
}

describe('Phase 2C-2 Handover Coordinator & Atomic Persistence', () => {
  it('commits handover and activity updates in a single atomic persistence write per transition', () => {
    const h = createAtomicTestHarness();
    const baseTime = new Date('2026-06-15T10:00:00.000Z');

    const created = h.apply(
      runCreateHandoverTransition(
        h.snapshot(),
        {
          title: 'Sprint 15 Release Handover',
          toUser: RECEIVER,
          summary: 'Covering auth migration and CloudWatch.',
          notes: 'Verify staging first.',
          taskIds: ['t4'],
        },
        SENDER,
        baseTime,
      ),
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(h.storage.writes).toBe(1);
    expect(h.getPayload().activity[0].type).toBe('handover_created');
    expect(h.getPayload().activity[0].meta?.handoverId).toBe(created.handover.id);

    const id = created.handover.id;

    // Publish -> single atomic write with both status and handover_published activity
    const published = h.apply(
      coordinatePublishHandover(
        h.snapshot(),
        id,
        SENDER,
        new Date(baseTime.getTime() + 500),
      ),
    );
    expect(published.ok).toBe(true);
    expect(h.storage.writes).toBe(2);
    expect(h.getPayload().activity[0].type).toBe('handover_published');

    // Acknowledge -> single atomic write with both approved status and handover_approved activity
    const approved = h.apply(
      coordinateAcknowledgeHandover(
        h.snapshot(),
        id,
        RECEIVER,
        new Date(baseTime.getTime() + 1000),
      ),
    );
    expect(approved.ok).toBe(true);
    expect(h.storage.writes).toBe(3);
    expect(h.getPayload().activity[0].type).toBe('handover_approved');

    // Archive -> single atomic write
    const archived = h.apply(
      coordinateArchiveHandover(
        h.snapshot(),
        id,
        SENDER,
        new Date(baseTime.getTime() + 1500),
      ),
    );
    expect(archived.ok).toBe(true);
    expect(h.storage.writes).toBe(4);
    expect(h.getPayload().activity[0].type).toBe('handover_archived');

    // Verify reload from storage matches exact final state with zero embedded tasks
    const reloaded = loadRelayState(h.storage);
    const savedHo = reloaded.state.handovers.find((item) => item.id === id)!;
    expect(savedHo.status).toBe('archived');
    expect(savedHo.acknowledged).toBe(true);
    expect(savedHo.taskIds).toEqual(['t4']);
    expect('tasks' in savedHo).toBe(false);
    expect(reloaded.state.activity.slice(0, 4).map((e) => e.type)).toEqual([
      'handover_archived',
      'handover_approved',
      'handover_published',
      'handover_created',
    ]);
  });

  it('handles rapid consecutive calls safely within 5 seconds without losing updates or dropping events', () => {
    const h = createAtomicTestHarness();
    const t0 = new Date('2026-06-15T12:00:00.000Z');
    const t1 = new Date('2026-06-15T12:00:00.500Z');
    const t2 = new Date('2026-06-15T12:00:01.000Z');
    const t3 = new Date('2026-06-15T12:00:01.500Z');
    const t4 = new Date('2026-06-15T12:00:02.000Z');
    const t5 = new Date('2026-06-15T12:00:02.500Z');
    const t6 = new Date('2026-06-15T12:00:03.000Z');
    const t7 = new Date('2026-06-15T12:00:03.500Z');

    const c = h.apply(
      runCreateHandoverTransition(
        h.snapshot(),
        {
          title: 'Rapid Lifecycle',
          toUser: RECEIVER,
          summary: 'Initial summary',
          notes: '',
          taskIds: ['t4'],
        },
        SENDER,
        t0,
      ),
    );
    if (!c.ok) throw new Error('Expected create');
    const id = c.handover.id;

    // Rapid consecutive task link, next step, edit, publish, reject, reopen, republish, acknowledge
    expect(h.apply(coordinateAddTaskToHandover(h.snapshot(), id, 't7', SENDER, t1)).ok).toBe(true);
    expect(h.apply(coordinateRemoveTaskFromHandover(h.snapshot(), id, 't4', SENDER, t1)).ok).toBe(true);
    expect(h.apply(coordinateAddNextStep(h.snapshot(), id, { description: 'Review rate limits' }, t1)).ok).toBe(true);
    expect(h.apply(coordinateEditHandover(h.snapshot(), id, { notes: 'Updated notes' }, SENDER, t1)).ok).toBe(true);
    expect(h.apply(coordinatePublishHandover(h.snapshot(), id, SENDER, t2)).ok).toBe(true);
    expect(h.apply(coordinateRejectHandover(h.snapshot(), id, RECEIVER, 'Need rollback link', t3)).ok).toBe(true);
    expect(h.apply(coordinateReopenHandover(h.snapshot(), id, SENDER, t4)).ok).toBe(true);
    expect(h.apply(coordinatePublishHandover(h.snapshot(), id, SENDER, t5)).ok).toBe(true);
    expect(h.apply(coordinateAcknowledgeHandover(h.snapshot(), id, RECEIVER, t6)).ok).toBe(true);
    expect(h.apply(coordinateArchiveHandover(h.snapshot(), id, SENDER, t7)).ok).toBe(true);

    const finalHo = h.getHydratedHandovers().find((item) => item.id === id)!;
    expect(finalHo.status).toBe('archived');
    expect(finalHo.tasks.map((t) => t.id)).toEqual(['t7']);
    expect(finalHo.notes).toBe('Updated notes');
    expect(finalHo.nextSteps).toHaveLength(1);
    expect(finalHo.statusHistory?.map((e) => e.action)).toEqual([
      'created',
      'edited',
      'edited',
      'edited',
      'published',
      'rejected',
      'reopened',
      'published',
      'acknowledged',
      'archived',
    ]);

    // Both `published` events within 3 seconds are preserved because `rejected` and `reopened` intervened
    const hoActivity = h
      .getPayload()
      .activity.filter((ev) => ev.meta?.handoverId === id)
      .map((ev) => ev.type);

    expect(hoActivity).toEqual([
      'handover_archived',
      'handover_approved',
      'handover_published',
      'handover_reopened',
      'handover_rejected',
      'handover_published',
      'handover_created',
    ]);
  });

  it('leaves handovers, activity, and storage untouched when transitions fail', () => {
    const h = createAtomicTestHarness();
    const beforeHandovers = h.getPayload().handovers;
    const beforeActivity = h.getPayload().activity;

    // Missing handover ID
    const missing = h.apply(coordinatePublishHandover(h.snapshot(), 'non-existent', SENDER));
    expect(missing.ok).toBe(false);

    // Non-receiver attempting to acknowledge/reject pending_review h1 (fromUser=u1, toUser=u2)
    const unauthorizedAck = h.apply(coordinateAcknowledgeHandover(h.snapshot(), 'h1', SENDER));
    expect(unauthorizedAck.ok).toBe(false);

    const thirdPartyReject = h.apply(coordinateRejectHandover(h.snapshot(), 'h1', OTHER, 'Reason'));
    expect(thirdPartyReject.ok).toBe(false);

    // Blank rejection reason by valid receiver
    const blankReject = h.apply(coordinateRejectHandover(h.snapshot(), 'h1', RECEIVER, '   '));
    expect(blankReject.ok).toBe(false);

    // Invalid status jump on approved h2
    const invalidReject = h.apply(
      coordinateRejectHandover(h.snapshot(), 'h2', MOCK_USERS[3], 'Too late'),
    );
    expect(invalidReject.ok).toBe(false);

    // Zero writes occurred and references/contents remain completely unchanged
    expect(h.storage.writes).toBe(0);
    expect(h.getPayload().handovers).toBe(beforeHandovers);
    expect(h.getPayload().activity).toBe(beforeActivity);
  });

  it('updates handover risk immediately on next-step mutations and canonical task edits', () => {
    const h = createAtomicTestHarness();

    // Create draft with t1 (score 25: 1 blocker +15, high complexity +10)
    const created = h.apply(
      runCreateHandoverTransition(
        h.snapshot(),
        {
          title: 'Canonical Sync Check',
          toUser: RECEIVER,
          summary: 'Sync test',
          notes: '',
          taskIds: ['t1'],
        },
        SENDER,
      ),
    );
    if (!created.ok) throw new Error('Expected draft');
    const id = created.handover.id;

    // Unresolved blocker (15) + complexity (5) + unacknowledged (10) + missing next steps (10) = 40
    expect(created.handover.riskScore).toBe(40);

    // Add a next step -> drops missing_next_steps (-10) => 30
    const withStep = h.apply(
      coordinateAddNextStep(h.snapshot(), id, { description: 'Chase security approval' }),
    );
    expect(withStep.ok).toBe(true);
    if (!withStep.ok) return;
    expect(withStep.handover.riskScore).toBe(30);

    // Toggle next step complete
    const stepId = withStep.handover.nextSteps[0].id;
    const toggled = h.apply(coordinateToggleNextStep(h.snapshot(), id, stepId));
    expect(toggled.ok).toBe(true);
    if (!toggled.ok) return;
    expect(toggled.handover.nextSteps[0].completed).toBe(true);

    // Resolve blocker b1 in canonical Task store -> handover score drops 30 -> 15 automatically on hydration
    h.mutateTask('t1', (t) => toggleBlockerResolvedOnTask(t, 'b1'));
    const hydratedAfterTaskEdit = h.getHydratedHandovers().find((item) => item.id === id)!;
    expect(hydratedAfterTaskEdit.riskScore).toBe(15);
    expect(hydratedAfterTaskEdit.tasks[0].blockers[0].resolved).toBe(true);

    // Remove next step -> adds missing_next_steps (+10) => 25
    const removedStep = h.apply(coordinateRemoveNextStep(h.snapshot(), id, stepId));
    expect(removedStep.ok).toBe(true);
    if (!removedStep.ok) return;
    expect(removedStep.handover.riskScore).toBe(25);
  });
});
