import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  ActivityEvent,
  PersistedHandover,
  PersistedTask,
  RelayStoragePayload,
  User,
} from '../types';
import { MOCK_USERS } from '../data/mock';
import {
  loadRelayState,
  resetDemoStorage,
  saveRelayState,
} from '../lib/storage';
import type { LoadStatus } from '../lib/storage';
import { ActivityProvider } from './ActivityContext';
import { TaskProvider } from './TaskContext';
import { HandoverProvider } from './HandoverContext';
import { WorkspaceContext } from './definitions';
import { useActivity, useHandovers, useTasks } from './hooks';

interface WorkspaceCoordinatorProps {
  children: ReactNode;
  initialUserId: string;
  initialLoadStatus: LoadStatus;
  storageError: string | null;
  setStorageError: (err: string | null) => void;
  payloadRef: React.MutableRefObject<RelayStoragePayload>;
}

function WorkspaceCoordinator({
  children,
  initialUserId,
  initialLoadStatus,
  storageError,
  setStorageError,
  payloadRef,
}: WorkspaceCoordinatorProps) {
  const { replaceTasks } = useTasks();
  const { replaceHandovers } = useHandovers();
  const { replaceActivity } = useActivity();

  const [currentUserId, setCurrentUserIdState] = useState(initialUserId);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>(initialLoadStatus);

  const currentUser: User =
    MOCK_USERS.find((u) => u.id === currentUserId) ?? MOCK_USERS[0];

  function persistPayload(next: RelayStoragePayload) {
    payloadRef.current = next;
    const res = saveRelayState(next);
    if (!res.ok) {
      setStorageError(res.error ?? 'Failed to save workspace changes locally.');
    }
  }

  function setCurrentUserId(userId: string) {
    setCurrentUserIdState(userId);
    persistPayload({ ...payloadRef.current, currentUserId: userId });
  }

  function resetDemoData() {
    const res = resetDemoStorage();
    payloadRef.current = res.state;
    replaceTasks(res.state.tasks);
    replaceHandovers(res.state.handovers);
    replaceActivity(res.state.activity);
    setCurrentUserIdState(res.state.currentUserId);
    setLoadStatus('seeded');
    setStorageError(res.error ?? null);
  }

  return (
    <WorkspaceContext.Provider
      value={{
        users: MOCK_USERS,
        currentUser,
        setCurrentUserId,
        loadStatus,
        storageError,
        dismissStorageError: () => setStorageError(null),
        resetDemoData,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function RelayProviders({ children }: { children: ReactNode }) {
  const [initialLoad] = useState(() => loadRelayState());
  const [storageError, setStorageError] = useState<string | null>(
    initialLoad.error ?? null,
  );
  const payloadRef = useRef<RelayStoragePayload>(initialLoad.state);

  function saveCurrent() {
    const res = saveRelayState(payloadRef.current);
    if (!res.ok) {
      setStorageError(res.error ?? 'Failed to save workspace changes locally.');
    }
  }

  function handleTasksPersist(tasks: PersistedTask[]) {
    payloadRef.current = { ...payloadRef.current, tasks };
    saveCurrent();
  }

  function handleHandoversPersist(handovers: PersistedHandover[]) {
    payloadRef.current = { ...payloadRef.current, handovers };
    saveCurrent();
  }

  function handleActivityPersist(activity: ActivityEvent[]) {
    payloadRef.current = { ...payloadRef.current, activity };
    saveCurrent();
  }

  function handleCommitHandoverAndActivity(
    handovers: PersistedHandover[],
    activity: ActivityEvent[],
  ) {
    payloadRef.current = {
      ...payloadRef.current,
      handovers,
      activity,
    };
    saveCurrent();
  }

  return (
    <ActivityProvider
      initialActivity={initialLoad.state.activity}
      onPersist={handleActivityPersist}
    >
      <TaskProvider
        initialTasks={initialLoad.state.tasks}
        onPersist={handleTasksPersist}
      >
        <HandoverProvider
          initialHandovers={initialLoad.state.handovers}
          onPersist={handleHandoversPersist}
          onCommitTransition={handleCommitHandoverAndActivity}
        >
          <WorkspaceCoordinator
            initialUserId={initialLoad.state.currentUserId}
            initialLoadStatus={initialLoad.status}
            storageError={storageError}
            setStorageError={setStorageError}
            payloadRef={payloadRef}
          >
            {children}
          </WorkspaceCoordinator>
        </HandoverProvider>
      </TaskProvider>
    </ActivityProvider>
  );
}
