import type {
  ActivityEvent,
  Handover,
  HandoverHistoryEntry,
  HandoverStatus,
  NextStep,
  PersistedHandover,
  PersistedTask,
  Priority,
  RelayStoragePayload,
  Task,
  TaskStatus,
  User,
} from '../types';
import {
  createInitialActivity,
  createInitialHandovers,
  createInitialTasks,
  MOCK_USERS,
} from '../data/mock';
import { computeHandoverRiskScore, computeTaskRiskScore } from './riskEngine';

export const STORAGE_KEY = 'relay.state';
export const CURRENT_STORAGE_VERSION = 1;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type LoadStatus = 'seeded' | 'loaded' | 'migrated' | 'recovered';

export interface LoadRelayStateResult {
  state: RelayStoragePayload;
  status: LoadStatus;
  error?: string;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

const VALID_TASK_STATUSES = new Set<TaskStatus>([
  'not_started',
  'in_progress',
  'blocked',
  'completed',
  'overdue',
]);

const VALID_PRIORITIES = new Set<Priority>(['low', 'medium', 'high', 'urgent']);

const VALID_HANDOVER_STATUSES = new Set<HandoverStatus>([
  'draft',
  'pending_review',
  'approved',
  'rejected',
  'archived',
]);

const VALID_HISTORY_ACTIONS = new Set([
  'created',
  'edited',
  'published',
  'acknowledged',
  'rejected',
  'reopened',
  'archived',
]);

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUser(value: unknown): value is User {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    typeof value.role === 'string' &&
    typeof value.team === 'string'
  );
}

function sanitizePersistedTask(raw: unknown): PersistedTask | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  if (typeof raw.status !== 'string' || !VALID_TASK_STATUSES.has(raw.status as TaskStatus)) {
    return null;
  }
  if (typeof raw.priority !== 'string' || !VALID_PRIORITIES.has(raw.priority as Priority)) {
    return null;
  }

  const nowIso = new Date().toISOString();

  return {
    id: raw.id,
    title: raw.title,
    description: typeof raw.description === 'string' ? raw.description : '',
    status: raw.status as TaskStatus,
    priority: raw.priority as Priority,
    owner: isUser(raw.owner) ? raw.owner : undefined,
    assignees: Array.isArray(raw.assignees) ? raw.assignees.filter(isUser) : [],
    deadline: typeof raw.deadline === 'string' ? raw.deadline : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso,
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter((t): t is string => typeof t === 'string')
      : [],
    blockers: Array.isArray(raw.blockers)
      ? raw.blockers.filter(
          (b) =>
            isRecord(b) &&
            typeof b.id === 'string' &&
            typeof b.description === 'string' &&
            isUser(b.raisedBy) &&
            typeof b.raisedAt === 'string' &&
            typeof b.resolved === 'boolean',
        )
      : [],
    handoverId: typeof raw.handoverId === 'string' ? raw.handoverId : undefined,
  };
}

function sanitizeNextStep(raw: unknown): NextStep | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || typeof raw.description !== 'string') return null;
  return {
    id: raw.id,
    description: raw.description,
    assignee: isUser(raw.assignee) ? raw.assignee : undefined,
    dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : undefined,
    completed: Boolean(raw.completed),
  };
}

function sanitizeHistoryEntry(raw: unknown): HandoverHistoryEntry | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.action !== 'string' ||
    !VALID_HISTORY_ACTIONS.has(raw.action) ||
    !isUser(raw.actor) ||
    typeof raw.timestamp !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    action: raw.action as HandoverHistoryEntry['action'],
    actor: raw.actor,
    timestamp: raw.timestamp,
    note: typeof raw.note === 'string' ? raw.note : undefined,
  };
}

function sanitizePersistedHandover(
  raw: unknown,
  rescuedTasks: Map<string, PersistedTask>,
): { handover: PersistedHandover; migratedEmbeddedTasks: boolean } | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  if (
    typeof raw.status !== 'string' ||
    !VALID_HANDOVER_STATUSES.has(raw.status as HandoverStatus)
  ) {
    return null;
  }
  if (!isUser(raw.fromUser) || !isUser(raw.toUser)) return null;

  let migratedEmbeddedTasks = false;
  let taskIds: string[] = [];

  if (Array.isArray(raw.taskIds)) {
    taskIds = raw.taskIds.filter((id): id is string => typeof id === 'string');
  } else if (Array.isArray(raw.tasks)) {
    // v0 legacy format stored embedded Task objects inside handovers
    migratedEmbeddedTasks = true;
    for (const embedded of raw.tasks) {
      const sanitized = sanitizePersistedTask(embedded);
      if (sanitized) {
        taskIds.push(sanitized.id);
        if (!rescuedTasks.has(sanitized.id)) {
          rescuedTasks.set(sanitized.id, sanitized);
        }
      }
    }
  } else {
    return null;
  }

  // Deduplicate taskIds while preserving order
  taskIds = Array.from(new Set(taskIds));

  // If raw still carried an embedded `tasks` array alongside `taskIds`, mark migrated so it is stripped
  if ('tasks' in raw) {
    migratedEmbeddedTasks = true;
  }

  const nowIso = new Date().toISOString();

  const handover: PersistedHandover = {
    id: raw.id,
    title: raw.title,
    status: raw.status as HandoverStatus,
    fromUser: raw.fromUser,
    toUser: raw.toUser,
    team: typeof raw.team === 'string' ? raw.team : raw.fromUser.team,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso,
    scheduledFor: typeof raw.scheduledFor === 'string' ? raw.scheduledFor : nowIso,
    taskIds,
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    aiSummary: typeof raw.aiSummary === 'string' ? raw.aiSummary : undefined,
    nextSteps: Array.isArray(raw.nextSteps)
      ? raw.nextSteps.map(sanitizeNextStep).filter((s): s is NextStep => s !== null)
      : [],
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    acknowledged: Boolean(raw.acknowledged),
    acknowledgedAt: typeof raw.acknowledgedAt === 'string' ? raw.acknowledgedAt : undefined,
    rejectionReason: typeof raw.rejectionReason === 'string' ? raw.rejectionReason : undefined,
    rejectedAt: typeof raw.rejectedAt === 'string' ? raw.rejectedAt : undefined,
    statusHistory: Array.isArray(raw.statusHistory)
      ? raw.statusHistory
          .map(sanitizeHistoryEntry)
          .filter((e): e is HandoverHistoryEntry => e !== null)
      : undefined,
  };

  return { handover, migratedEmbeddedTasks };
}

function sanitizeActivityEvent(raw: unknown): ActivityEvent | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.type !== 'string' ||
    !isUser(raw.actor) ||
    typeof raw.subject !== 'string' ||
    typeof raw.timestamp !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    type: raw.type as ActivityEvent['type'],
    actor: raw.actor,
    subject: raw.subject,
    timestamp: raw.timestamp,
    meta: isRecord(raw.meta)
      ? Object.fromEntries(
          Object.entries(raw.meta).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
          ),
        )
      : undefined,
  };
}

// ─── Public Seed & Migration API ──────────────────────────────────────────────

/**
 * Generates a fresh canonical seeded payload (with relative timestamps).
 */
export function createSeedRelayPayload(): RelayStoragePayload {
  return {
    version: CURRENT_STORAGE_VERSION,
    tasks: createInitialTasks(),
    handovers: createInitialHandovers(),
    activity: createInitialActivity(),
    currentUserId: MOCK_USERS[0].id,
  };
}

/**
 * Validates and migrates raw parsed storage JSON into v1 RelayStoragePayload.
 * Returns null when the data is unrecoverable or from an unsupported future version.
 */
export function migrateRelayPayload(raw: unknown): {
  payload: RelayStoragePayload;
  migrated: boolean;
} | null {
  if (!isRecord(raw)) return null;

  const version = typeof raw.version === 'number' ? raw.version : 0;
  if (version > CURRENT_STORAGE_VERSION || version < 0) {
    return null;
  }

  if (!Array.isArray(raw.tasks) || !Array.isArray(raw.handovers)) {
    return null;
  }

  const taskMap = new Map<string, PersistedTask>();
  for (const item of raw.tasks) {
    const task = sanitizePersistedTask(item);
    if (!task) return null;
    taskMap.set(task.id, task);
  }

  const handovers: PersistedHandover[] = [];
  let hadEmbeddedTasks = false;

  for (const item of raw.handovers) {
    const result = sanitizePersistedHandover(item, taskMap);
    if (!result) return null;
    if (result.migratedEmbeddedTasks) {
      hadEmbeddedTasks = true;
    }
    handovers.push(result.handover);
  }

  const activity = Array.isArray(raw.activity)
    ? raw.activity
        .map(sanitizeActivityEvent)
        .filter((e): e is ActivityEvent => e !== null)
    : createInitialActivity();

  const currentUserId =
    typeof raw.currentUserId === 'string' &&
    MOCK_USERS.some((u) => u.id === raw.currentUserId)
      ? raw.currentUserId
      : MOCK_USERS[0].id;

  const migrated = version < CURRENT_STORAGE_VERSION || hadEmbeddedTasks;

  return {
    payload: {
      version: CURRENT_STORAGE_VERSION,
      tasks: Array.from(taskMap.values()),
      handovers,
      activity,
      currentUserId,
    },
    migrated,
  };
}

// ─── Storage Read / Write / Reset ─────────────────────────────────────────────

export function saveRelayState(
  state: RelayStoragePayload,
  storage: StorageLike | null = getBrowserStorage(),
): SaveResult {
  if (!storage) {
    return { ok: false, error: 'Browser localStorage is unavailable.' };
  }
  try {
    const payload: RelayStoragePayload = {
      ...state,
      version: CURRENT_STORAGE_VERSION,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to save workspace data.';
    return { ok: false, error: message };
  }
}

export function loadRelayState(
  storage: StorageLike | null = getBrowserStorage(),
): LoadRelayStateResult {
  if (!storage) {
    return {
      state: createSeedRelayPayload(),
      status: 'seeded',
      error: 'Browser localStorage is unavailable; changes will not persist across reloads.',
    };
  }

  let rawText: string | null = null;
  try {
    rawText = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createSeedRelayPayload(),
      status: 'recovered',
      error: 'Unable to read localStorage; loaded default demo workspace.',
    };
  }

  if (rawText === null) {
    const seed = createSeedRelayPayload();
    const saveRes = saveRelayState(seed, storage);
    return {
      state: seed,
      status: 'seeded',
      error: saveRes.ok ? undefined : saveRes.error,
    };
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    const result = migrateRelayPayload(parsed);
    if (!result) {
      const seed = createSeedRelayPayload();
      saveRelayState(seed, storage);
      return {
        state: seed,
        status: 'recovered',
        error: 'Stored RELAY data was invalid or incompatible and was restored to demo defaults.',
      };
    }

    if (result.migrated) {
      const saveRes = saveRelayState(result.payload, storage);
      return {
        state: result.payload,
        status: 'migrated',
        error: saveRes.ok ? undefined : saveRes.error,
      };
    }

    return { state: result.payload, status: 'loaded' };
  } catch {
    const seed = createSeedRelayPayload();
    saveRelayState(seed, storage);
    return {
      state: seed,
      status: 'recovered',
      error: 'Stored RELAY data was corrupted and was restored to demo defaults.',
    };
  }
}

export function resetDemoStorage(
  storage: StorageLike | null = getBrowserStorage(),
): { state: RelayStoragePayload; error?: string } {
  const seed = createSeedRelayPayload();
  if (!storage) {
    return {
      state: seed,
      error: 'Browser localStorage is unavailable.',
    };
  }
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Continue and attempt overwrite via saveRelayState
  }
  const saveRes = saveRelayState(seed, storage);
  return {
    state: seed,
    error: saveRes.ok ? undefined : saveRes.error,
  };
}

// ─── Canonical Hydration Helpers ──────────────────────────────────────────────

/**
 * Derives live Task objects (with canonical risk scores) from PersistedTask records.
 */
export function hydrateTasks(
  persistedTasks: PersistedTask[],
  now: Date = new Date(),
): Task[] {
  return persistedTasks.map((t) => {
    const { score, level, flags } = computeTaskRiskScore(t, now);
    return {
      ...t,
      riskScore: score,
      riskLevel: level,
      riskFlags: flags,
    };
  });
}

/**
 * Derives live Handover objects from PersistedHandover records and the canonical
 * Task store, recalculating handover risk scores and deduplicated flags.
 */
export function hydrateHandovers(
  persistedHandovers: PersistedHandover[],
  canonicalTasks: Task[],
  now: Date = new Date(),
): Handover[] {
  const taskMap = new Map<string, Task>(canonicalTasks.map((t) => [t.id, t]));

  return persistedHandovers.map((h) => {
    const tasks = h.taskIds
      .map((id) => taskMap.get(id))
      .filter((t): t is Task => Boolean(t));

    const { taskIds: _ignored, ...rest } = h;
    const base = { ...rest, tasks };
    const { score, level, flags } = computeHandoverRiskScore(base, now);

    return {
      ...base,
      riskScore: score,
      riskLevel: level,
      riskFlags: flags,
    };
  });
}
