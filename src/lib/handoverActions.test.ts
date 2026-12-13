import { describe, expect, it } from 'vitest';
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
import {
  createSeedRelayPayload,
  hydrateHandovers,
  hydrateTasks,
  loadRelayState,
  saveRelayState,
} from './storage';
import type { StorageLike } from './storage';
import { MOCK_USERS } from '../data/mock';

const T0 = new Date('2026-06-15T10:00:00.000Z');
const T1 = new Date('2026-06-15T11:00:00.000Z');
const T2 = new Date('2026-06-15T12:00:00.000Z');
const T3 = new Date('2026-06-15T13:00:00.000Z');

const SENDER = MOCK_USERS[0];   // Sarah Chen
const RECEIVER = MOCK_USERS[1]; // Marcus Webb
const OTHER = MOCK_USERS[2];    // Priya Nair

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

describe('Phase 2C-1 Handover Domain State Machine', () => {
  it('validates and creates a handover draft with taskIds and history', () => {
    const missingTitle = createHandoverDraft(
      {
        title: '   ',
        toUser: RECEIVER,
        summary: 'Summary',
        notes: '',
        taskIds: ['t1'],
      },
      SENDER,
      T0,
    );
    expect(missingTitle.ok).toBe(false);

    const selfReceiver = createHandoverDraft(
      {
        title: 'Self handover',
        toUser: SENDER,
        summary: 'Summary',
        notes: '',
        taskIds: ['t1'],
      },
      SENDER,
      T0,
    );
    expect(selfReceiver.ok).toBe(false);

    const created = createHandoverDraft(
      {
        title: '  Platform Sprint 15  ',
        toUser: RECEIVER,
        summary: '  Critical auth work  ',
        notes: '  Watch IAM blocker  ',
        taskIds: ['t1', 't2', 't1'],
      },
      SENDER,
      T0,
    );

    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.handover.status).toBe('draft');
    expect(created.handover.title).toBe('Platform Sprint 15');
    expect(created.handover.taskIds).toEqual(['t1', 't2']);
    expect(created.handover.acknowledged).toBe(false);
    expect(created.handover.statusHistory).toHaveLength(1);
    expect(created.handover.statusHistory?.[0].action).toBe('created');
    expect(created.activityEvent?.type).toBe('handover_created');
  });

  it('edits draft and rejected handovers, manages taskIds, and blocks edits on approved/archived', () => {
    const created = createHandoverDraft(
      {
        title: 'Draft v1',
        toUser: RECEIVER,
        summary: '',
        notes: '',
        taskIds: ['t1'],
      },
      SENDER,
      T0,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const addedTask = addTaskIdToHandover(created.handover, 't3', SENDER, T1);
    expect(addedTask.ok).toBe(true);
    if (!addedTask.ok) return;
    expect(addedTask.handover.taskIds).toEqual(['t1', 't3']);

    // Duplicate task add is a safe no-op without bloating history
    const dupTask = addTaskIdToHandover(addedTask.handover, 't3', SENDER, T1);
    expect(dupTask.ok).toBe(true);
    if (!dupTask.ok) return;
    expect(dupTask.handover.statusHistory).toHaveLength(
      addedTask.handover.statusHistory?.length ?? 0,
    );

    const removedTask = removeTaskIdFromHandover(addedTask.handover, 't1', SENDER, T1);
    expect(removedTask.ok).toBe(true);
    if (!removedTask.ok) return;
    expect(removedTask.handover.taskIds).toEqual(['t3']);

    const edited = editHandoverDraft(
      removedTask.handover,
      { title: 'Draft v2', summary: 'Ready for review' },
      SENDER,
      T1,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.handover.id).toBe(created.handover.id);
    expect(edited.handover.createdAt).toBe(created.handover.createdAt);
    expect(edited.handover.title).toBe('Draft v2');
    expect(edited.handover.summary).toBe('Ready for review');

    // Publish and approve, then verify edit is rejected
    const published = publishHandover(edited.handover, SENDER, T2);
    expect(published.ok).toBe(true);
    if (!published.ok) return;

    const approved = acknowledgeHandover(published.handover, RECEIVER, T3);
    expect(approved.ok).toBe(true);
    if (!approved.ok) return;

    const editApproved = editHandoverDraft(approved.handover, { title: 'Illegal edit' }, SENDER, T3);
    expect(editApproved.ok).toBe(false);
  });

  it('validates summary and taskIds before publishing', () => {
    const emptyDraft = createHandoverDraft(
      {
        title: 'Incomplete Draft',
        toUser: RECEIVER,
        summary: '   ',
        notes: '',
        taskIds: [],
      },
      SENDER,
      T0,
    );
    expect(emptyDraft.ok).toBe(true);
    if (!emptyDraft.ok) return;

    const missingSummary = publishHandover(emptyDraft.handover, SENDER, T1);
    expect(missingSummary.ok).toBe(false);
    if (!missingSummary.ok) {
      expect(missingSummary.error).toMatch(/summary/i);
    }

    const withSummary = editHandoverDraft(
      emptyDraft.handover,
      { summary: 'Detailed summary' },
      SENDER,
      T1,
    );
    expect(withSummary.ok).toBe(true);
    if (!withSummary.ok) return;

    const missingTasks = publishHandover(withSummary.handover, SENDER, T1);
    expect(missingTasks.ok).toBe(false);
    if (!missingTasks.ok) {
      expect(missingTasks.error).toMatch(/task/i);
    }

    const withTask = addTaskIdToHandover(withSummary.handover, 't1', SENDER, T1);
    expect(withTask.ok).toBe(true);
    if (!withTask.ok) return;

    const published = publishHandover(withTask.handover, SENDER, T2);
    expect(published.ok).toBe(true);
    if (!published.ok) return;
    expect(published.handover.status).toBe('pending_review');
    expect(published.activityEvent?.type).toBe('handover_published');
  });

  it('strictly enforces actor.id === toUser.id for acknowledgement and rejection', () => {
    const created = createHandoverDraft(
      {
        title: 'Auth Shift',
        toUser: RECEIVER,
        summary: 'Take over auth migration',
        notes: '',
        taskIds: ['t1'],
      },
      SENDER,
      T0,
    );
    if (!created.ok) throw new Error('Expected draft creation');

    const published = publishHandover(created.handover, SENDER, T1);
    if (!published.ok) throw new Error('Expected publish');

    // Sender cannot acknowledge
    const senderAck = acknowledgeHandover(published.handover, SENDER, T2);
    expect(senderAck.ok).toBe(false);

    // Unrelated user cannot acknowledge or reject
    const otherAck = acknowledgeHandover(published.handover, OTHER, T2);
    expect(otherAck.ok).toBe(false);
    const otherReject = rejectHandover(published.handover, OTHER, 'Not ready', T2);
    expect(otherReject.ok).toBe(false);

    // Receiver cannot reject without a mandatory reason
    const blankReject = rejectHandover(published.handover, RECEIVER, '   ', T2);
    expect(blankReject.ok).toBe(false);
    if (!blankReject.ok) {
      expect(blankReject.error).toMatch(/reason/i);
    }

    // Receiver rejects with valid reason
    const validReject = rejectHandover(
      published.handover,
      RECEIVER,
      'Missing rollback steps in notes.',
      T2,
    );
    expect(validReject.ok).toBe(true);
    if (!validReject.ok) return;

    expect(validReject.handover.status).toBe('rejected');
    expect(validReject.handover.acknowledged).toBe(false);
    expect(validReject.handover.rejectionReason).toBe('Missing rollback steps in notes.');
    expect(validReject.handover.rejectedAt).toBe(T2.toISOString());
    expect(validReject.activityEvent?.type).toBe('handover_rejected');

    // Receiver can acknowledge after reopen + republish
    const reopened = reopenHandover(validReject.handover, SENDER, T3);
    expect(reopened.ok).toBe(true);
    if (!reopened.ok) return;
    expect(reopened.handover.status).toBe('draft');
    expect(reopened.handover.rejectionReason).toBe('Missing rollback steps in notes.');
    expect(reopened.activityEvent?.type).toBe('handover_reopened');

    const republished = publishHandover(reopened.handover, SENDER, T3);
    expect(republished.ok).toBe(true);
    if (!republished.ok) return;
    expect(republished.handover.rejectionReason).toBeUndefined();

    const approved = acknowledgeHandover(republished.handover, RECEIVER, T3);
    expect(approved.ok).toBe(true);
    if (!approved.ok) return;
    expect(approved.handover.status).toBe('approved');
    expect(approved.handover.acknowledged).toBe(true);
    expect(approved.handover.acknowledgedAt).toBe(T3.toISOString());
    expect(approved.activityEvent?.type).toBe('handover_approved');
  });

  it('archives approved handovers and blocks all invalid transitions', () => {
    const created = createHandoverDraft(
      {
        title: 'Infra Handover',
        toUser: RECEIVER,
        summary: 'All nominal',
        notes: '',
        taskIds: ['t4'],
      },
      SENDER,
      T0,
    );
    if (!created.ok) throw new Error('Expected draft');

    // Invalid: draft -> approved, draft -> rejected, draft -> archived, draft -> reopened
    expect(acknowledgeHandover(created.handover, RECEIVER, T1).ok).toBe(false);
    expect(rejectHandover(created.handover, RECEIVER, 'No', T1).ok).toBe(false);
    expect(archiveHandover(created.handover, SENDER, T1).ok).toBe(false);
    expect(reopenHandover(created.handover, SENDER, T1).ok).toBe(false);

    const published = publishHandover(created.handover, SENDER, T1);
    if (!published.ok) throw new Error('Expected publish');

    // Invalid: pending_review -> archived, pending_review -> reopened
    expect(archiveHandover(published.handover, SENDER, T2).ok).toBe(false);
    expect(reopenHandover(published.handover, SENDER, T2).ok).toBe(false);

    const approved = acknowledgeHandover(published.handover, RECEIVER, T2);
    if (!approved.ok) throw new Error('Expected approve');

    // Invalid: approved -> rejected, approved -> published
    expect(rejectHandover(approved.handover, RECEIVER, 'Too late', T3).ok).toBe(false);
    expect(publishHandover(approved.handover, SENDER, T3).ok).toBe(false);

    const archived = archiveHandover(approved.handover, SENDER, T3);
    expect(archived.ok).toBe(true);
    if (!archived.ok) return;
    expect(archived.handover.status).toBe('archived');
    expect(archived.activityEvent?.type).toBe('handover_archived');

    // Archived is terminal
    expect(reopenHandover(archived.handover, SENDER, T3).ok).toBe(false);
    expect(addNextStepToHandover(archived.handover, { description: 'Step' }, T3).ok).toBe(false);
  });

  it('manages next steps and recalculates handover risk accordingly', () => {
    const seed = createSeedRelayPayload();
    const tasks = hydrateTasks(seed.tasks);

    const created = createHandoverDraft(
      {
        title: 'Clean Handover',
        toUser: RECEIVER,
        summary: 'Monitoring dashboard',
        notes: '',
        taskIds: ['t4'], // healthy low-risk task (score 0)
      },
      SENDER,
      T0,
    );
    if (!created.ok) throw new Error('Expected draft');

    // Unacknowledged (+10) + missing next steps (+10) = 20
    expect(hydrateHandovers([created.handover], tasks)[0].riskScore).toBe(20);

    // Invalid blank next step
    expect(addNextStepToHandover(created.handover, { description: '   ' }, T1).ok).toBe(false);

    // Add a next step -> drops missing_next_steps (-10) => 10
    const withStep = addNextStepToHandover(
      created.handover,
      { description: 'Check CloudWatch alarm', assignee: RECEIVER },
      T1,
    );
    expect(withStep.ok).toBe(true);
    if (!withStep.ok) return;
    expect(hydrateHandovers([withStep.handover], tasks)[0].riskScore).toBe(10);

    // Toggle next step completed
    const stepId = withStep.handover.nextSteps[0].id;
    const toggled = toggleNextStepOnHandover(withStep.handover, stepId, T2);
    expect(toggled.ok).toBe(true);
    if (!toggled.ok) return;
    expect(toggled.handover.nextSteps[0].completed).toBe(true);

    // Remove next step -> risk returns to 20
    const removed = removeNextStepFromHandover(toggled.handover, stepId, T3);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(hydrateHandovers([removed.handover], tasks)[0].riskScore).toBe(20);
  });

  it('deduplicates only genuinely consecutive duplicate events without suppressing valid rapid transitions', () => {
    const created1 = createHandoverDraft(
      {
        title: 'Shift A',
        toUser: RECEIVER,
        summary: 'Summary',
        notes: '',
        taskIds: ['t1'],
      },
      SENDER,
      T0,
    );
    const created2 = createHandoverDraft(
      {
        title: 'Shift A',
        toUser: RECEIVER,
        summary: 'Summary',
        notes: '',
        taskIds: ['t1'],
      },
      SENDER,
      new Date(T0.getTime() + 1000),
    );
    if (!created1.ok || !created1.activityEvent || !created2.ok || !created2.activityEvent) {
      throw new Error('Expected activity events');
    }

    expect(created1.activityEvent.meta?.handoverId).toBe(created1.handover.id);

    // Consecutive identical event on same handoverId within 5s is deduplicated
    let events = prependUniqueActivity([], created1.activityEvent);
    const duplicate = {
      ...created1.activityEvent,
      id: 'a-dup',
      timestamp: new Date(T0.getTime() + 1000).toISOString(),
    };
    events = prependUniqueActivity(events, duplicate);
    expect(events).toHaveLength(1);

    // Different handoverId with same title within 5s is NOT suppressed
    if (created2.handover.id !== created1.handover.id) {
      events = prependUniqueActivity(events, created2.activityEvent);
      expect(events).toHaveLength(2);
    }

    // Legitimate rapid cycle within 5s: publish -> reject -> reopen -> republish -> reject
    const tPlus1s = new Date(T0.getTime() + 1000);
    const tPlus2s = new Date(T0.getTime() + 2000);
    const tPlus3s = new Date(T0.getTime() + 3000);
    const tPlus4s = new Date(T0.getTime() + 4000);

    const pub1 = publishHandover(created1.handover, SENDER, tPlus1s);
    if (!pub1.ok || !pub1.activityEvent) throw new Error('Expected pub1');
    const rej1 = rejectHandover(pub1.handover, RECEIVER, 'Missing details', tPlus2s);
    if (!rej1.ok || !rej1.activityEvent) throw new Error('Expected rej1');
    const reop = reopenHandover(rej1.handover, SENDER, tPlus3s);
    if (!reop.ok || !reop.activityEvent) throw new Error('Expected reop');
    const pub2 = publishHandover(reop.handover, SENDER, tPlus4s);
    if (!pub2.ok || !pub2.activityEvent) throw new Error('Expected pub2');
    const rej2 = rejectHandover(pub2.handover, RECEIVER, 'Missing details', tPlus4s);
    if (!rej2.ok || !rej2.activityEvent) throw new Error('Expected rej2');

    let cycleEvents = prependUniqueActivity([], pub1.activityEvent);
    cycleEvents = prependUniqueActivity(cycleEvents, rej1.activityEvent);
    cycleEvents = prependUniqueActivity(cycleEvents, reop.activityEvent);
    cycleEvents = prependUniqueActivity(cycleEvents, pub2.activityEvent);
    cycleEvents = prependUniqueActivity(cycleEvents, rej2.activityEvent);

    expect(cycleEvents).toHaveLength(5);
    expect(cycleEvents.map((e) => e.type)).toEqual([
      'handover_rejected',
      'handover_published',
      'handover_reopened',
      'handover_rejected',
      'handover_published',
    ]);
  });

  it('persists rejection metadata, history, and taskIds without embedded tasks across reload', () => {
    const storage = createMemoryStorage();
    const initial = loadRelayState(storage).state;

    const h1 = initial.handovers.find((h) => h.id === 'h1')!;
    const rejected = rejectHandover(h1, RECEIVER, 'Need updated staging ETA', T1);
    expect(rejected.ok).toBe(true);
    if (!rejected.ok) return;

    const nextHandovers = initial.handovers.map((h) =>
      h.id === 'h1' ? rejected.handover : h,
    );
    const nextActivity = rejected.activityEvent
      ? prependUniqueActivity(initial.activity, rejected.activityEvent)
      : initial.activity;

    const saveRes = saveRelayState(
      { ...initial, handovers: nextHandovers, activity: nextActivity },
      storage,
    );
    expect(saveRes.ok).toBe(true);

    const reloaded = loadRelayState(storage);
    expect(reloaded.status).toBe('loaded');

    const reloadedH1 = reloaded.state.handovers.find((h) => h.id === 'h1')!;
    expect(reloadedH1.status).toBe('rejected');
    expect(reloadedH1.rejectionReason).toBe('Need updated staging ETA');
    expect(reloadedH1.rejectedAt).toBe(T1.toISOString());
    expect(reloadedH1.taskIds).toEqual(h1.taskIds);
    expect('tasks' in reloadedH1).toBe(false);
    expect(reloadedH1.statusHistory?.some((e) => e.action === 'rejected')).toBe(true);
    expect(reloaded.state.activity[0].type).toBe('handover_rejected');
  });
});
