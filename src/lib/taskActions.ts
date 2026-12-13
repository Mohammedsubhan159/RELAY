import type {
  Blocker,
  PersistedTask,
  Priority,
  TaskStatus,
  User,
} from '../types';

export interface TaskFormInput {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  owner?: User;
  assignees: User[];
  deadline?: string; // ISO string or YYYY-MM-DD date input string
  tags: string[];
  initialBlockerDescription?: string;
}

export interface TaskValidationResult {
  valid: boolean;
  errors: {
    title?: string;
    deadline?: string;
    initialBlockerDescription?: string;
  };
}

/**
 * Converts a YYYY-MM-DD date input string into an end-of-day local ISO string
 * so tasks due today are not falsely flagged as overdue mid-day.
 * If already a full ISO timestamp, returns it normalized if valid.
 */
export function dateInputToIso(value?: string): string | undefined {
  if (!value || !value.trim()) return undefined;
  const trimmed = value.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    const localEndOfDay = new Date(year, month, day, 23, 59, 59, 999);
    return Number.isNaN(localEndOfDay.getTime())
      ? undefined
      : localEndOfDay.toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/**
 * Formats an ISO timestamp into YYYY-MM-DD (local date) for <input type="date">.
 */
export function isoToDateInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const tag = part.trim();
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      result.push(tag);
    }
  }
  return result;
}

export function validateTaskInput(input: {
  title: string;
  deadline?: string;
  initialBlockerDescription?: string;
}): TaskValidationResult {
  const errors: TaskValidationResult['errors'] = {};

  if (!input.title.trim()) {
    errors.title = 'Task title is required.';
  }

  if (input.deadline && input.deadline.trim()) {
    const iso = dateInputToIso(input.deadline);
    if (!iso) {
      errors.deadline = 'Please enter a valid deadline date.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateBlockerDescription(description: string): string | null {
  if (!description.trim()) {
    return 'Blocker description is required.';
  }
  return null;
}

function makeId(prefix: string, now: Date): string {
  return `${prefix}-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`;
}

function syncAssigneesWithOwner(assignees: User[], owner?: User): User[] {
  const deduped = new Map<string, User>();
  if (owner) {
    deduped.set(owner.id, owner);
  }
  for (const user of assignees) {
    if (!deduped.has(user.id)) {
      deduped.set(user.id, user);
    }
  }
  return Array.from(deduped.values());
}

/**
 * Builds a new PersistedTask from validated form input.
 */
export function createTaskRecord(
  input: TaskFormInput,
  actor: User,
  now: Date = new Date(),
): PersistedTask {
  const nowIso = now.toISOString();
  const blockers: Blocker[] = [];

  if (input.initialBlockerDescription?.trim()) {
    blockers.push({
      id: makeId('b', now),
      description: input.initialBlockerDescription.trim(),
      raisedBy: actor,
      raisedAt: nowIso,
      resolved: false,
    });
  }

  return {
    id: makeId('t', now),
    title: input.title.trim(),
    description: input.description.trim(),
    status: input.status,
    priority: input.priority,
    owner: input.owner,
    assignees: syncAssigneesWithOwner(input.assignees, input.owner),
    deadline: dateInputToIso(input.deadline),
    createdAt: nowIso,
    updatedAt: nowIso,
    tags: input.tags,
    blockers,
  };
}

/**
 * Updates editable fields on an existing task while preserving id and createdAt.
 */
export function updateTaskRecord(
  prev: PersistedTask,
  patch: Partial<
    Pick<
      PersistedTask,
      'title' | 'description' | 'status' | 'priority' | 'owner' | 'assignees' | 'deadline' | 'tags'
    >
  >,
  now: Date = new Date(),
): PersistedTask {
  const hasOwnerPatch = 'owner' in patch;
  const nextOwner = hasOwnerPatch ? patch.owner : prev.owner;
  const baseAssignees = 'assignees' in patch && patch.assignees ? patch.assignees : prev.assignees;
  const nextAssignees = hasOwnerPatch
    ? nextOwner
      ? syncAssigneesWithOwner(baseAssignees, nextOwner)
      : prev.owner
        ? baseAssignees.filter((u) => u.id !== prev.owner?.id)
        : baseAssignees
    : baseAssignees;

  const nextDeadline =
    'deadline' in patch ? dateInputToIso(patch.deadline) : prev.deadline;

  return {
    ...prev,
    id: prev.id,
    createdAt: prev.createdAt,
    title: 'title' in patch && patch.title !== undefined ? patch.title.trim() : prev.title,
    description:
      'description' in patch && patch.description !== undefined
        ? patch.description.trim()
        : prev.description,
    status: patch.status ?? prev.status,
    priority: patch.priority ?? prev.priority,
    owner: nextOwner,
    assignees: nextAssignees,
    deadline: nextDeadline,
    tags: patch.tags ?? prev.tags,
    updatedAt: now.toISOString(),
  };
}

export function addBlockerToTask(
  prev: PersistedTask,
  description: string,
  raisedBy: User,
  now: Date = new Date(),
): PersistedTask {
  const nowIso = now.toISOString();
  const blocker: Blocker = {
    id: makeId('b', now),
    description: description.trim(),
    raisedBy,
    raisedAt: nowIso,
    resolved: false,
  };
  return {
    ...prev,
    blockers: [...prev.blockers, blocker],
    updatedAt: nowIso,
  };
}

export function editBlockerOnTask(
  prev: PersistedTask,
  blockerId: string,
  description: string,
  now: Date = new Date(),
): PersistedTask {
  const nowIso = now.toISOString();
  return {
    ...prev,
    blockers: prev.blockers.map((b) =>
      b.id === blockerId ? { ...b, description: description.trim() } : b,
    ),
    updatedAt: nowIso,
  };
}

export function toggleBlockerResolvedOnTask(
  prev: PersistedTask,
  blockerId: string,
  now: Date = new Date(),
): PersistedTask {
  const nowIso = now.toISOString();
  return {
    ...prev,
    blockers: prev.blockers.map((b) => {
      if (b.id !== blockerId) return b;
      const resolved = !b.resolved;
      return {
        ...b,
        resolved,
        resolvedAt: resolved ? nowIso : undefined,
      };
    }),
    updatedAt: nowIso,
  };
}

export function removeBlockerFromTask(
  prev: PersistedTask,
  blockerId: string,
  now: Date = new Date(),
): PersistedTask {
  return {
    ...prev,
    blockers: prev.blockers.filter((b) => b.id !== blockerId),
    updatedAt: now.toISOString(),
  };
}
