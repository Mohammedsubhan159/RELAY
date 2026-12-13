import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  User as UserIcon,
  Tag,
  AlertCircle,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  RotateCcw,
  ArrowRightLeft,
} from 'lucide-react';
import { Header } from '../components/layout/Header';
import { StatusBadge, PriorityBadge, RiskBadge } from '../components/ui/Badge';
import { Avatar, AvatarGroup } from '../components/ui/Avatar';
import { RiskBreakdown } from '../components/risk/RiskBreakdown';
import { RiskFlagList } from '../components/risk/RiskFlagList';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { useActivity, useHandovers, useTasks, useWorkspace } from '../context/hooks';
import {
  isoToDateInput,
  validateBlockerDescription,
} from '../lib/taskActions';
import type { TaskFormInput } from '../lib/taskActions';
import type { ActivityEvent, TaskStatus } from '../types';

const STATUS_CHOICES: { value: TaskStatus; label: string }[] = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'blocked',     label: 'Blocked'     },
  { value: 'overdue',     label: 'Overdue'     },
  { value: 'completed',   label: 'Completed'   },
];

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    getTaskById,
    editTask,
    assignOwner,
    updateDeadline,
    updateStatus,
    addBlocker,
    editBlocker,
    toggleBlockerResolved,
    removeBlocker,
  } = useTasks();
  const { handovers } = useHandovers();
  const { recordActivity } = useActivity();
  const { users, currentUser } = useWorkspace();

  const task = id ? getTaskById(id) : undefined;

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [newBlockerText, setNewBlockerText] = useState('');
  const [newBlockerError, setNewBlockerError] = useState<string | null>(null);
  const [editingBlockerId, setEditingBlockerId] = useState<string | null>(null);
  const [editingBlockerText, setEditingBlockerText] = useState('');
  const [editingBlockerError, setEditingBlockerError] = useState<string | null>(null);

  if (!task) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Task not found" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <p className="text-surface-500">This task does not exist.</p>
            <Link to="/tasks" className="btn-secondary">
              <ArrowLeft className="w-4 h-4" /> Back to Tasks
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentTask = task;
  const linkedHandovers = handovers.filter((h) =>
    h.tasks.some((t) => t.id === currentTask.id),
  );

  function logEvent(
    type: ActivityEvent['type'],
    subject: string,
    meta?: Record<string, string>,
  ) {
    recordActivity({
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      actor: currentUser,
      subject,
      timestamp: new Date().toISOString(),
      meta,
    });
  }

  function handleEditSubmit(input: TaskFormInput) {
    const prevOwnerId = currentTask.owner?.id;
    const prevStatus = currentTask.status;
    const prevDeadline = currentTask.deadline;

    editTask(currentTask.id, {
      title: input.title,
      description: input.description,
      status: input.status,
      priority: input.priority,
      owner: input.owner,
      assignees: input.assignees,
      deadline: input.deadline,
      tags: input.tags,
    });

    if (input.status !== prevStatus) {
      if (input.status === 'completed') {
        logEvent('task_completed', input.title.trim());
      } else if (input.status === 'blocked') {
        logEvent('task_blocked', input.title.trim());
      }
    }
    if (input.owner && input.owner.id !== prevOwnerId) {
      logEvent('owner_assigned', input.title.trim());
    }
    if (input.deadline && input.deadline !== isoToDateInput(prevDeadline)) {
      logEvent('deadline_set', input.title.trim());
    }

    setEditModalOpen(false);
  }

  function handleStatusChange(nextStatus: TaskStatus) {
    if (nextStatus === currentTask.status) return;
    updateStatus(currentTask.id, nextStatus);
    if (nextStatus === 'completed') {
      logEvent('task_completed', currentTask.title);
    } else if (nextStatus === 'blocked') {
      logEvent('task_blocked', currentTask.title);
    }
  }

  function handleOwnerChange(nextOwnerId: string) {
    const nextOwner = users.find((u) => u.id === nextOwnerId);
    if (nextOwner?.id === currentTask.owner?.id) return;
    assignOwner(currentTask.id, nextOwner);
    if (nextOwner) {
      logEvent('owner_assigned', currentTask.title);
    }
  }

  function handleDeadlineChange(nextDateValue: string) {
    updateDeadline(currentTask.id, nextDateValue || undefined);
    if (nextDateValue) {
      logEvent('deadline_set', currentTask.title);
    }
  }

  function handleAddBlocker(e: React.FormEvent) {
    e.preventDefault();
    const err = validateBlockerDescription(newBlockerText);
    if (err) {
      setNewBlockerError(err);
      return;
    }
    addBlocker(currentTask.id, newBlockerText, currentUser);
    logEvent('risk_raised', currentTask.title, { flag: newBlockerText.trim() });
    setNewBlockerText('');
    setNewBlockerError(null);
  }

  function startEditingBlocker(blockerId: string, description: string) {
    setEditingBlockerId(blockerId);
    setEditingBlockerText(description);
    setEditingBlockerError(null);
  }

  function saveBlockerEdit(blockerId: string) {
    const err = validateBlockerDescription(editingBlockerText);
    if (err) {
      setEditingBlockerError(err);
      return;
    }
    editBlocker(currentTask.id, blockerId, editingBlockerText);
    setEditingBlockerId(null);
    setEditingBlockerText('');
    setEditingBlockerError(null);
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        title={currentTask.title}
        subtitle={`Task · ${currentTask.id}`}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditModalOpen(true)}
              className="btn-primary"
            >
              <Pencil className="w-4 h-4" /> Edit Task
            </button>
            <Link to="/tasks" className="btn-secondary">
              <ArrowLeft className="w-4 h-4" /> Back
            </Link>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Left column */}
          <div className="xl:col-span-2 space-y-6">

            {/* Summary card */}
            <div className="card p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-lg font-semibold text-surface-900">{currentTask.title}</h2>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <PriorityBadge priority={currentTask.priority} />
                  <StatusBadge status={currentTask.status} />
                </div>
              </div>

              {currentTask.description ? (
                <p className="text-sm text-surface-600 leading-relaxed">{currentTask.description}</p>
              ) : (
                <p className="text-sm text-amber-600 italic">
                  No description provided — edit this task to add handover context.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-surface-100">
                {/* Owner */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="detail-owner-select"
                    className="text-xs text-surface-400 flex items-center gap-1"
                  >
                    <UserIcon className="w-3 h-3" /> Owner
                  </label>
                  <select
                    id="detail-owner-select"
                    value={currentTask.owner?.id ?? ''}
                    onChange={(e) => handleOwnerChange(e.target.value)}
                    className="input text-xs py-1.5"
                    aria-label="Task owner"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>

                {/* Status */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="detail-status-select"
                    className="text-xs text-surface-400 flex items-center gap-1"
                  >
                    Status
                  </label>
                  <select
                    id="detail-status-select"
                    value={currentTask.status}
                    onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
                    className="input text-xs py-1.5"
                    aria-label="Task status"
                  >
                    {STATUS_CHOICES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>

                {/* Deadline */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="detail-deadline-input"
                      className="text-xs text-surface-400 flex items-center gap-1"
                    >
                      <Calendar className="w-3 h-3" /> Deadline
                    </label>
                    {currentTask.deadline && (
                      <button
                        type="button"
                        onClick={() => handleDeadlineChange('')}
                        className="text-xs text-surface-400 hover:text-surface-700"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    id="detail-deadline-input"
                    type="date"
                    value={isoToDateInput(currentTask.deadline)}
                    onChange={(e) => handleDeadlineChange(e.target.value)}
                    className="input text-xs py-1.5"
                    aria-label="Task deadline"
                  />
                </div>

                {/* Assignees & Tags */}
                <div className="space-y-2">
                  <div>
                    <div className="text-xs text-surface-400 mb-1 flex items-center gap-1">
                      <UserIcon className="w-3 h-3" /> Assignees
                    </div>
                    {currentTask.assignees.length > 0
                      ? <AvatarGroup users={currentTask.assignees} max={4} size="xs" />
                      : <span className="text-xs text-surface-400">None</span>}
                  </div>
                  <div>
                    <div className="text-xs text-surface-400 mb-1 flex items-center gap-1">
                      <Tag className="w-3 h-3" /> Tags
                    </div>
                    {currentTask.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {currentTask.tags.map((tag) => (
                          <span key={tag} className="px-1.5 py-0.5 bg-surface-100 text-surface-500 rounded text-xs">
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-surface-400">None</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Blockers */}
            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="section-title">Blockers</h3>
                <span className="text-xs text-surface-400">
                  {currentTask.blockers.filter((b) => !b.resolved).length} open
                </span>
              </div>

              {/* Add blocker form */}
              <form onSubmit={handleAddBlocker} noValidate className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newBlockerText}
                    onChange={(e) => {
                      setNewBlockerText(e.target.value);
                      if (newBlockerError) setNewBlockerError(null);
                    }}
                    placeholder="Add a blocker preventing progress…"
                    aria-label="New blocker description"
                    className="input flex-1 text-sm"
                  />
                  <button type="submit" className="btn-secondary flex-shrink-0">
                    <Plus className="w-4 h-4" /> Add Blocker
                  </button>
                </div>
                {newBlockerError && (
                  <p className="text-xs text-red-600">{newBlockerError}</p>
                )}
              </form>

              {currentTask.blockers.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>No blockers — this task is unblocked.</span>
                </div>
              ) : (
                <ul className="space-y-3">
                  {currentTask.blockers.map((b) => {
                    const isEditing = editingBlockerId === b.id;
                    return (
                      <li
                        key={b.id}
                        className={`px-4 py-3 rounded-lg border ${b.resolved ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}
                      >
                        <div className="flex items-start gap-3">
                          {b.resolved
                            ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                            : <AlertCircle  className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />}

                          <div className="flex-1 min-w-0">
                            {isEditing ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={editingBlockerText}
                                  onChange={(e) => {
                                    setEditingBlockerText(e.target.value);
                                    if (editingBlockerError) setEditingBlockerError(null);
                                  }}
                                  aria-label="Edit blocker description"
                                  className="input text-sm bg-white"
                                />
                                {editingBlockerError && (
                                  <p className="text-xs text-red-600">{editingBlockerError}</p>
                                )}
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => saveBlockerEdit(b.id)}
                                    className="btn-primary text-xs px-3 py-1"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingBlockerId(null)}
                                    className="btn-ghost text-xs px-3 py-1"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p className={`text-sm font-medium ${b.resolved ? 'text-green-800 line-through' : 'text-red-800'}`}>
                                  {b.description}
                                </p>
                                <div className="flex items-center flex-wrap gap-2 mt-1 text-xs text-surface-500">
                                  <Avatar user={b.raisedBy} size="xs" />
                                  <span>Raised by {b.raisedBy.name}</span>
                                  <span>·</span>
                                  <span>{new Date(b.raisedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                                  {b.resolved && (
                                    <span className="text-green-700 font-medium">
                                      · Resolved{b.resolvedAt ? ` ${new Date(b.resolvedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}
                                    </span>
                                  )}
                                </div>
                              </>
                            )}
                          </div>

                          {!isEditing && (
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleBlockerResolved(currentTask.id, b.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-white border border-surface-200 hover:bg-surface-50 text-surface-700"
                              >
                                {b.resolved ? (
                                  <>
                                    <RotateCcw className="w-3 h-3" /> Reopen
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 text-green-600" /> Resolve
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditingBlocker(b.id, b.description)}
                                aria-label="Edit blocker"
                                className="p-1.5 rounded bg-white border border-surface-200 hover:bg-surface-50 text-surface-600"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeBlocker(currentTask.id, b.id)}
                                aria-label="Remove blocker"
                                className="p-1.5 rounded bg-white border border-surface-200 hover:bg-red-50 text-red-600"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Risk flags */}
            <div className="card p-5 space-y-3">
              <h3 className="section-title">Risk Flags</h3>
              <RiskFlagList flags={currentTask.riskFlags} />
            </div>
          </div>

          {/* Right column — risk breakdown, timeline, linked handovers */}
          <div className="space-y-6">
            <RiskBreakdown task={currentTask} />

            {/* Timestamps */}
            <div className="card p-5 space-y-3">
              <h3 className="section-title text-sm">Timeline</h3>
              <div className="space-y-2 text-xs text-surface-500">
                <div className="flex justify-between">
                  <span>Created</span>
                  <span className="font-medium text-surface-700">
                    {new Date(currentTask.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Last updated</span>
                  <span className="font-medium text-surface-700">
                    {new Date(currentTask.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                {currentTask.deadline && (
                  <div className="flex justify-between">
                    <span>Deadline</span>
                    <span className="font-medium text-surface-700">
                      {new Date(currentTask.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Linked handovers */}
            <div className="card p-5 space-y-3">
              <h3 className="section-title text-sm flex items-center gap-1.5">
                <ArrowRightLeft className="w-3.5 h-3.5 text-surface-500" />
                Referenced in Handovers
              </h3>
              {linkedHandovers.length === 0 ? (
                <p className="text-xs text-surface-400">Not included in any handover yet.</p>
              ) : (
                <ul className="space-y-2">
                  {linkedHandovers.map((h) => (
                    <li key={h.id}>
                      <Link
                        to={`/handovers/${h.id}`}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-surface-200 hover:border-brand-300 hover:bg-surface-50 transition-colors"
                      >
                        <span className="text-xs font-medium text-surface-800 truncate">{h.title}</span>
                        <RiskBadge level={h.riskLevel} score={h.riskScore} size="sm" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {editModalOpen && (
        <TaskFormModal
          mode="edit"
          initialTask={currentTask}
          onClose={() => setEditModalOpen(false)}
          onSubmit={handleEditSubmit}
        />
      )}
    </div>
  );
}
