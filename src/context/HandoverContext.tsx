import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ActivityEvent, Handover, PersistedHandover, User } from '../types';
import { hydrateHandovers } from '../lib/storage';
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
} from '../lib/handoverCoordinator';
import type {
  HandoverContextResult,
  HandoverCoordinatorResult,
  HandoverCoordinatorState,
} from '../lib/handoverCoordinator';
import type { HandoverDraftInput, NextStepInput } from '../lib/handoverActions';
import { HandoverContext } from './definitions';
import { useActivity, useTasks } from './hooks';

function toPersistedHandover(h: Handover): PersistedHandover {
  const {
    tasks,
    riskScore: _score,
    riskLevel: _level,
    riskFlags: _flags,
    ...rest
  } = h;
  return {
    ...rest,
    taskIds: Array.from(new Set(tasks.map((t) => t.id))),
  };
}

interface HandoverProviderProps {
  children: ReactNode;
  initialHandovers: PersistedHandover[];
  onPersist?: (handovers: PersistedHandover[]) => void;
  onCommitTransition?: (
    handovers: PersistedHandover[],
    activity: ActivityEvent[],
  ) => void;
}

export function HandoverProvider({
  children,
  initialHandovers,
  onPersist,
  onCommitTransition,
}: HandoverProviderProps) {
  const { tasks } = useTasks();
  const { getLatestActivity, replaceActivity } = useActivity();
  const [persistedHandovers, setPersistedHandovers] =
    useState<PersistedHandover[]>(initialHandovers);
  const latestRef = useRef<PersistedHandover[]>(initialHandovers);

  const handovers = useMemo(
    () => hydrateHandovers(persistedHandovers, tasks),
    [persistedHandovers, tasks],
  );

  function commitHandoversOnly(next: PersistedHandover[]) {
    latestRef.current = next;
    setPersistedHandovers(next);
    onPersist?.(next);
  }

  function applyCoordinatorResult(
    res: HandoverCoordinatorResult,
  ): HandoverContextResult {
    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    latestRef.current = res.nextHandovers;
    setPersistedHandovers(res.nextHandovers);
    replaceActivity(res.nextActivity);

    if (onCommitTransition) {
      onCommitTransition(res.nextHandovers, res.nextActivity);
    } else {
      onPersist?.(res.nextHandovers);
    }

    return { ok: true, handover: res.handover };
  }

  function snapshotCoordinatorState(): HandoverCoordinatorState {
    return {
      handovers: latestRef.current,
      activity: getLatestActivity(),
      tasks,
    };
  }

  function addPersistedHandover(h: PersistedHandover) {
    commitHandoversOnly([h, ...latestRef.current]);
  }

  function addHandover(h: Handover) {
    addPersistedHandover(toPersistedHandover(h));
  }

  function updateHandover(
    id: string,
    updater: (prev: PersistedHandover) => PersistedHandover,
  ) {
    const next = latestRef.current.map((h) => (h.id === id ? updater(h) : h));
    commitHandoversOnly(next);
  }

  function replaceHandovers(nextHandovers: PersistedHandover[]) {
    latestRef.current = nextHandovers;
    setPersistedHandovers(nextHandovers);
  }

  function createHandover(
    input: HandoverDraftInput,
    actor: User,
  ): HandoverContextResult {
    return applyCoordinatorResult(
      runCreateHandoverTransition(snapshotCoordinatorState(), input, actor),
    );
  }

  function editHandover(
    id: string,
    patch: Partial<HandoverDraftInput>,
    actor: User,
  ): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateEditHandover(snapshotCoordinatorState(), id, patch, actor),
    );
  }

  function addTaskToHandover(
    id: string,
    taskId: string,
    actor: User,
  ): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateAddTaskToHandover(snapshotCoordinatorState(), id, taskId, actor),
    );
  }

  function removeTaskFromHandover(
    id: string,
    taskId: string,
    actor: User,
  ): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateRemoveTaskFromHandover(snapshotCoordinatorState(), id, taskId, actor),
    );
  }

  function publishHandover(id: string, actor: User): HandoverContextResult {
    return applyCoordinatorResult(
      coordinatePublishHandover(snapshotCoordinatorState(), id, actor),
    );
  }

  function acknowledgeHandover(id: string, actor: User): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateAcknowledgeHandover(snapshotCoordinatorState(), id, actor),
    );
  }

  function rejectHandover(
    id: string,
    actor: User,
    reason: string,
  ): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateRejectHandover(snapshotCoordinatorState(), id, actor, reason),
    );
  }

  function reopenHandover(id: string, actor: User): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateReopenHandover(snapshotCoordinatorState(), id, actor),
    );
  }

  function archiveHandover(id: string, actor: User): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateArchiveHandover(snapshotCoordinatorState(), id, actor),
    );
  }

  function addNextStep(id: string, input: NextStepInput): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateAddNextStep(snapshotCoordinatorState(), id, input),
    );
  }

  function toggleNextStep(id: string, stepId: string): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateToggleNextStep(snapshotCoordinatorState(), id, stepId),
    );
  }

  function removeNextStep(id: string, stepId: string): HandoverContextResult {
    return applyCoordinatorResult(
      coordinateRemoveNextStep(snapshotCoordinatorState(), id, stepId),
    );
  }

  return (
    <HandoverContext.Provider
      value={{
        handovers,
        persistedHandovers,
        addHandover,
        addPersistedHandover,
        updateHandover,
        replaceHandovers,
        createHandover,
        editHandover,
        addTaskToHandover,
        removeTaskFromHandover,
        publishHandover,
        acknowledgeHandover,
        rejectHandover,
        reopenHandover,
        archiveHandover,
        addNextStep,
        toggleNextStep,
        removeNextStep,
      }}
    >
      {children}
    </HandoverContext.Provider>
  );
}
