import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PersistedTask, Task, TaskStatus, User } from '../types';
import { hydrateTasks } from '../lib/storage';
import {
  addBlockerToTask,
  createTaskRecord,
  editBlockerOnTask,
  removeBlockerFromTask,
  toggleBlockerResolvedOnTask,
  updateTaskRecord,
} from '../lib/taskActions';
import type { TaskFormInput } from '../lib/taskActions';
import { computeTaskRiskScore } from '../lib/riskEngine';
import { TaskContext } from './definitions';
import type { TaskPatch } from './definitions';

interface TaskProviderProps {
  children: ReactNode;
  initialTasks: PersistedTask[];
  onPersist?: (tasks: PersistedTask[]) => void;
}

export function TaskProvider({
  children,
  initialTasks,
  onPersist,
}: TaskProviderProps) {
  const [persistedTasks, setPersistedTasks] = useState<PersistedTask[]>(initialTasks);
  const latestRef = useRef<PersistedTask[]>(initialTasks);

  const tasks = useMemo(() => hydrateTasks(persistedTasks), [persistedTasks]);

  function commit(next: PersistedTask[]) {
    latestRef.current = next;
    setPersistedTasks(next);
    onPersist?.(next);
  }

  function getTaskById(id: string): Task | undefined {
    return tasks.find((t) => t.id === id);
  }

  function addTask(task: PersistedTask) {
    commit([task, ...latestRef.current]);
  }

  function updateTask(
    id: string,
    updater: (prev: PersistedTask) => PersistedTask,
  ) {
    const next = latestRef.current.map((t) => (t.id === id ? updater(t) : t));
    commit(next);
  }

  function replaceTasks(nextTasks: PersistedTask[]) {
    latestRef.current = nextTasks;
    setPersistedTasks(nextTasks);
  }

  function createTask(input: TaskFormInput, actor: User): Task {
    const record = createTaskRecord(input, actor);
    commit([record, ...latestRef.current]);
    const { score, level, flags } = computeTaskRiskScore(record);
    return {
      ...record,
      riskScore: score,
      riskLevel: level,
      riskFlags: flags,
    };
  }

  function editTask(id: string, patch: TaskPatch) {
    updateTask(id, (prev) => updateTaskRecord(prev, patch));
  }

  function assignOwner(id: string, owner?: User) {
    updateTask(id, (prev) => updateTaskRecord(prev, { owner }));
  }

  function updateDeadline(id: string, deadline?: string) {
    updateTask(id, (prev) => updateTaskRecord(prev, { deadline }));
  }

  function updateStatus(id: string, status: TaskStatus) {
    updateTask(id, (prev) => updateTaskRecord(prev, { status }));
  }

  function addBlocker(id: string, description: string, raisedBy: User) {
    updateTask(id, (prev) => addBlockerToTask(prev, description, raisedBy));
  }

  function editBlocker(id: string, blockerId: string, description: string) {
    updateTask(id, (prev) => editBlockerOnTask(prev, blockerId, description));
  }

  function toggleBlockerResolved(id: string, blockerId: string) {
    updateTask(id, (prev) => toggleBlockerResolvedOnTask(prev, blockerId));
  }

  function removeBlocker(id: string, blockerId: string) {
    updateTask(id, (prev) => removeBlockerFromTask(prev, blockerId));
  }

  return (
    <TaskContext.Provider
      value={{
        tasks,
        persistedTasks,
        getTaskById,
        addTask,
        updateTask,
        replaceTasks,
        createTask,
        editTask,
        assignOwner,
        updateDeadline,
        updateStatus,
        addBlocker,
        editBlocker,
        toggleBlockerResolved,
        removeBlocker,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
}
