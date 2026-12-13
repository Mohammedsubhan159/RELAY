import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Priority, Task, TaskStatus, User } from '../../types';
import { useWorkspace } from '../../context/hooks';
import {
  isoToDateInput,
  parseTagsInput,
  validateTaskInput,
} from '../../lib/taskActions';
import type { TaskFormInput } from '../../lib/taskActions';

interface TaskFormModalProps {
  mode: 'create' | 'edit';
  initialTask?: Task;
  onClose: () => void;
  onSubmit: (input: TaskFormInput) => void;
}

const STATUS_CHOICES: { value: TaskStatus; label: string }[] = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'blocked',     label: 'Blocked'     },
  { value: 'overdue',     label: 'Overdue'     },
  { value: 'completed',   label: 'Completed'   },
];

const PRIORITY_CHOICES: { value: Priority; label: string }[] = [
  { value: 'low',    label: 'Low'    },
  { value: 'medium', label: 'Medium' },
  { value: 'high',   label: 'High'   },
  { value: 'urgent', label: 'Urgent' },
];

export function TaskFormModal({
  mode,
  initialTask,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const { users, currentUser } = useWorkspace();

  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(
    initialTask?.status ?? 'not_started',
  );
  const [priority, setPriority] = useState<Priority>(
    initialTask?.priority ?? 'medium',
  );
  const [ownerId, setOwnerId] = useState<string>(
    initialTask?.owner?.id ?? (mode === 'create' ? currentUser.id : ''),
  );
  const [assigneeIds, setAssigneeIds] = useState<string[]>(
    initialTask?.assignees.map((u) => u.id) ?? [],
  );
  const [deadline, setDeadline] = useState<string>(
    isoToDateInput(initialTask?.deadline),
  );
  const [tagsRaw, setTagsRaw] = useState<string>(
    initialTask?.tags.join(', ') ?? '',
  );
  const [initialBlocker, setInitialBlocker] = useState<string>('');
  const [errors, setErrors] = useState<{ title?: string; deadline?: string }>({});

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function toggleAssignee(id: string) {
    setAssigneeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateTaskInput({ title, deadline });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const owner: User | undefined = users.find((u) => u.id === ownerId);
    const assignees: User[] = users.filter((u) => assigneeIds.includes(u.id));

    onSubmit({
      title,
      description,
      status,
      priority,
      owner,
      assignees,
      deadline: deadline || undefined,
      tags: parseTagsInput(tagsRaw),
      initialBlockerDescription:
        mode === 'create' && initialBlocker.trim() ? initialBlocker : undefined,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="bg-white rounded-xl border border-surface-200 shadow-panel w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-200 flex-shrink-0 bg-white">
          <h2 id="task-modal-title" className="text-base font-semibold text-surface-900">
            {mode === 'create' ? 'Create New Task' : 'Edit Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-surface-100 text-surface-500 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form body + pinned footer */}
        <form onSubmit={handleSubmit} noValidate className="flex-1 min-h-0 flex flex-col bg-white">
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
          {/* Title */}
          <div className="space-y-1">
            <label htmlFor="task-title" className="block text-sm font-medium text-surface-700">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g. Replace Chiller #2 pressure relief valve"
              className="input"
              autoFocus
              required
            />
            {errors.title && (
              <p className="text-xs text-red-600">{errors.title}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label htmlFor="task-description" className="block text-sm font-medium text-surface-700">
              Description
            </label>
            <textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Provide clear context so the next shift can act without guessing…"
              className="input resize-none"
            />
          </div>

          {/* Status & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="task-status" className="block text-sm font-medium text-surface-700">
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="input"
              >
                {STATUS_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="task-priority" className="block text-sm font-medium text-surface-700">
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="input"
              >
                {PRIORITY_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Owner & Deadline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="task-owner" className="block text-sm font-medium text-surface-700">
                Owner
              </label>
              <select
                id="task-owner"
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="input"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.role}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="task-deadline" className="block text-sm font-medium text-surface-700">
                  Deadline
                </label>
                {deadline && (
                  <button
                    type="button"
                    onClick={() => setDeadline('')}
                    className="text-xs text-surface-500 hover:text-surface-700"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                id="task-deadline"
                type="date"
                value={deadline}
                onChange={(e) => {
                  setDeadline(e.target.value);
                  if (errors.deadline) setErrors((prev) => ({ ...prev, deadline: undefined }));
                }}
                className="input"
              />
              {errors.deadline && (
                <p className="text-xs text-red-600">{errors.deadline}</p>
              )}
            </div>
          </div>

          {/* Assignees */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-surface-700">Assignees</span>
            <div className="flex flex-wrap gap-2">
              {users.map((u) => {
                const selected = assigneeIds.includes(u.id) || ownerId === u.id;
                const isOwner = ownerId === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => !isOwner && toggleAssignee(u.id)}
                    disabled={isOwner}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      selected
                        ? 'bg-brand-50 text-brand-700 border-brand-300'
                        : 'bg-white text-surface-600 border-surface-200 hover:border-surface-300'
                    } ${isOwner ? 'opacity-80 cursor-default' : ''}`}
                    title={isOwner ? 'Owner is automatically assigned' : undefined}
                  >
                    {u.name}{isOwner ? ' (Owner)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-1">
            <label htmlFor="task-tags" className="block text-sm font-medium text-surface-700">
              Tags <span className="text-surface-400 font-normal">(comma-separated)</span>
            </label>
            <input
              id="task-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="e.g. hvac, electrical, complex"
              className="input"
            />
          </div>

          {/* Optional initial blocker in create mode */}
          {mode === 'create' && (
            <div className="space-y-1">
              <label htmlFor="task-blocker" className="block text-sm font-medium text-surface-700">
                Initial Blocker <span className="text-surface-400 font-normal">(optional)</span>
              </label>
              <input
                id="task-blocker"
                type="text"
                value={initialBlocker}
                onChange={(e) => setInitialBlocker(e.target.value)}
                placeholder="Describe any active blocker right now…"
                className="input"
              />
            </div>
          )}
          </div>

          {/* Pinned footer actions */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-200 bg-surface-50 flex-shrink-0">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {mode === 'create' ? 'Create Task' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
