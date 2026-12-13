import { createContext } from 'react';
import type {
  ActivityEvent,
  Handover,
  PersistedHandover,
  PersistedTask,
  Task,
  TaskStatus,
  User,
} from '../types';
import type { LoadStatus } from '../lib/storage';
import type { HandoverDraftInput, NextStepInput } from '../lib/handoverActions';
import type { HandoverContextResult } from '../lib/handoverCoordinator';
import type { TaskFormInput, updateTaskRecord } from '../lib/taskActions';

export type TaskPatch = Parameters<typeof updateTaskRecord>[1];

export interface ActivityContextValue {
  activity: ActivityEvent[];
  getLatestActivity: () => ActivityEvent[];
  recordActivity: (event: ActivityEvent) => void;
  recordUniqueActivity: (event: ActivityEvent) => void;
  replaceActivity: (events: ActivityEvent[]) => void;
}

export interface TaskContextValue {
  tasks: Task[];
  persistedTasks: PersistedTask[];
  getTaskById: (id: string) => Task | undefined;
  addTask: (task: PersistedTask) => void;
  updateTask: (id: string, updater: (prev: PersistedTask) => PersistedTask) => void;
  replaceTasks: (nextTasks: PersistedTask[]) => void;
  createTask: (input: TaskFormInput, actor: User) => Task;
  editTask: (id: string, patch: TaskPatch) => void;
  assignOwner: (id: string, owner?: User) => void;
  updateDeadline: (id: string, deadline?: string) => void;
  updateStatus: (id: string, status: TaskStatus) => void;
  addBlocker: (id: string, description: string, raisedBy: User) => void;
  editBlocker: (id: string, blockerId: string, description: string) => void;
  toggleBlockerResolved: (id: string, blockerId: string) => void;
  removeBlocker: (id: string, blockerId: string) => void;
}

export interface HandoverContextValue {
  handovers: Handover[];
  persistedHandovers: PersistedHandover[];
  addHandover: (h: Handover) => void;
  addPersistedHandover: (h: PersistedHandover) => void;
  updateHandover: (
    id: string,
    updater: (prev: PersistedHandover) => PersistedHandover,
  ) => void;
  replaceHandovers: (nextHandovers: PersistedHandover[]) => void;
  createHandover: (input: HandoverDraftInput, actor: User) => HandoverContextResult;
  editHandover: (
    id: string,
    patch: Partial<HandoverDraftInput>,
    actor: User,
  ) => HandoverContextResult;
  addTaskToHandover: (id: string, taskId: string, actor: User) => HandoverContextResult;
  removeTaskFromHandover: (id: string, taskId: string, actor: User) => HandoverContextResult;
  publishHandover: (id: string, actor: User) => HandoverContextResult;
  acknowledgeHandover: (id: string, actor: User) => HandoverContextResult;
  rejectHandover: (id: string, actor: User, reason: string) => HandoverContextResult;
  reopenHandover: (id: string, actor: User) => HandoverContextResult;
  archiveHandover: (id: string, actor: User) => HandoverContextResult;
  addNextStep: (id: string, input: NextStepInput) => HandoverContextResult;
  toggleNextStep: (id: string, stepId: string) => HandoverContextResult;
  removeNextStep: (id: string, stepId: string) => HandoverContextResult;
}

export interface MobileNavContextValue {
  mobileNavOpen: boolean;
  openMobileNav: () => void;
  closeMobileNav: () => void;
}

export interface WorkspaceContextValue {
  users: User[];
  currentUser: User;
  setCurrentUserId: (userId: string) => void;
  loadStatus: LoadStatus;
  storageError: string | null;
  dismissStorageError: () => void;
  resetDemoData: () => void;
}

export const ActivityContext = createContext<ActivityContextValue | null>(null);
export const TaskContext = createContext<TaskContextValue | null>(null);
export const HandoverContext = createContext<HandoverContextValue | null>(null);
export const MobileNavContext = createContext<MobileNavContextValue | null>(null);
export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
