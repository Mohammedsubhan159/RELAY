import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { NextStep, Task, User } from '../../types';
import { RiskBadge, StatusBadge } from '../ui/Badge';
import {
  validateHandoverDraftInput,
  validateHandoverForPublish,
  validateNextStepDescription,
} from '../../lib/handoverActions';
import type { HandoverDraftInput } from '../../lib/handoverActions';

export interface HandoverFormProps {
  mode: 'create' | 'edit';
  fromUser: User;
  users: User[];
  availableTasks: Task[];
  initialValues?: {
    title: string;
    toUserId: string;
    team: string;
    summary: string;
    notes: string;
    taskIds: string[];
    nextSteps: NextStep[];
  };
  submitError?: string | null;
  onCancel: () => void;
  onSaveDraft: (input: HandoverDraftInput) => void;
  onPublish?: (input: HandoverDraftInput) => void;
}

export function HandoverForm({
  mode,
  fromUser,
  users,
  availableTasks,
  initialValues,
  submitError,
  onCancel,
  onSaveDraft,
  onPublish,
}: HandoverFormProps) {
  const receiverOptions = users.filter((u) => u.id !== fromUser.id);

  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [receiverId, setReceiverId] = useState(initialValues?.toUserId ?? '');
  const [team, setTeam] = useState(initialValues?.team ?? fromUser.team);
  const [summary, setSummary] = useState(initialValues?.summary ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>(
    initialValues?.taskIds ?? [],
  );
  const [nextSteps, setNextSteps] = useState<NextStep[]>(
    initialValues?.nextSteps ?? [],
  );

  // Inline next-step builder state
  const [stepDesc, setStepDesc] = useState('');
  const [stepAssigneeId, setStepAssigneeId] = useState('');
  const [stepDueDate, setStepDueDate] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);

  const [errors, setErrors] = useState<{
    title?: string;
    receiver?: string;
    summary?: string;
    tasks?: string;
  }>({});

  function toggleTask(id: string) {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
    if (errors.tasks) {
      setErrors((prev) => ({ ...prev, tasks: undefined }));
    }
  }

  function handleAddStep() {
    const descErr = validateNextStepDescription(stepDesc);
    if (descErr) {
      setStepError(descErr);
      return;
    }

    const assignee = users.find((u) => u.id === stepAssigneeId);
    const newStep: NextStep = {
      id: `ns-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: stepDesc.trim(),
      assignee,
      dueDate: stepDueDate || undefined,
      completed: false,
    };

    setNextSteps((prev) => [...prev, newStep]);
    setStepDesc('');
    setStepAssigneeId('');
    setStepDueDate('');
    setStepError(null);
  }

  function handleRemoveStep(stepId: string) {
    setNextSteps((prev) => prev.filter((s) => s.id !== stepId));
  }

  function buildInput(): HandoverDraftInput {
    const toUser = users.find((u) => u.id === receiverId);
    return {
      title,
      toUser,
      team: team.trim() || fromUser.team,
      summary,
      notes,
      taskIds: selectedTaskIds,
      nextSteps,
    };
  }

  function handleDraftSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = buildInput();
    const validation = validateHandoverDraftInput(
      { title: input.title, toUser: input.toUser },
      fromUser,
    );
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    onSaveDraft(input);
  }

  function handlePublishClick() {
    if (!onPublish) return;
    const input = buildInput();
    const validation = validateHandoverForPublish({
      title: input.title,
      fromUser,
      toUser: input.toUser as User,
      summary: input.summary,
      taskIds: input.taskIds,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    onPublish(input);
  }

  return (
    <form onSubmit={handleDraftSubmit} noValidate className="space-y-5">
      {submitError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
        >
          {submitError}
        </div>
      )}

      {/* Title */}
      <div className="space-y-1.5">
        <label htmlFor="handover-title" className="block text-sm font-medium text-surface-700">
          Handover Title <span className="text-red-500">*</span>
        </label>
        <input
          id="handover-title"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
          }}
          placeholder="e.g. HVAC & Controls — Night Shift Handover"
          className="input"
          required
        />
        {errors.title && <p className="text-xs text-red-600">{errors.title}</p>}
      </div>

      {/* Receiver & Team */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="handover-receiver" className="block text-sm font-medium text-surface-700">
            Receiver <span className="text-red-500">*</span>
          </label>
          <select
            id="handover-receiver"
            value={receiverId}
            onChange={(e) => {
              setReceiverId(e.target.value);
              if (errors.receiver) setErrors((prev) => ({ ...prev, receiver: undefined }));
            }}
            className="input"
            required
          >
            <option value="">Select a team member…</option>
            {receiverOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} — {u.role}
              </option>
            ))}
          </select>
          {errors.receiver && <p className="text-xs text-red-600">{errors.receiver}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="handover-team" className="block text-sm font-medium text-surface-700">
            Team
          </label>
          <input
            id="handover-team"
            type="text"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            placeholder="e.g. HVAC & Controls"
            className="input"
          />
        </div>
      </div>

      {/* Summary */}
      <div className="space-y-1.5">
        <label htmlFor="handover-summary" className="block text-sm font-medium text-surface-700">
          Handover Summary{' '}
          <span className="text-surface-400 font-normal">(required to publish)</span>
        </label>
        <textarea
          id="handover-summary"
          value={summary}
          onChange={(e) => {
            setSummary(e.target.value);
            if (errors.summary) setErrors((prev) => ({ ...prev, summary: undefined }));
          }}
          rows={3}
          placeholder="Summarise the current state, key blockers, and top priorities for the receiver…"
          className="input resize-none"
        />
        {errors.summary && <p className="text-xs text-red-600">{errors.summary}</p>}
      </div>

      {/* Task selection */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="block text-sm font-medium text-surface-700">
            Included Tasks{' '}
            <span className="text-surface-400 font-normal">
              ({selectedTaskIds.length} selected — at least 1 required to publish)
            </span>
          </span>
        </div>
        {availableTasks.length === 0 ? (
          <div className="p-4 rounded-lg border border-surface-200 text-xs text-surface-400 text-center">
            No tasks available in the workspace yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {availableTasks.map((task) => {
              const checked = selectedTaskIds.includes(task.id);
              return (
                <label
                  key={task.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors duration-150 ${
                    checked
                      ? 'bg-brand-50 border-brand-300'
                      : 'bg-white border-surface-200 hover:border-surface-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTask(task.id)}
                    className="w-4 h-4 rounded border-surface-300 text-brand-600 accent-brand-600 flex-shrink-0"
                  />
                  <span className="flex-1 text-sm text-surface-800 leading-snug truncate">
                    {task.title}
                  </span>
                  <StatusBadge status={task.status} />
                  <RiskBadge level={task.riskLevel} score={task.riskScore} size="sm" />
                </label>
              );
            })}
          </div>
        )}
        {errors.tasks && <p className="text-xs text-red-600">{errors.tasks}</p>}
      </div>

      {/* Next steps builder */}
      <div className="space-y-2.5 pt-2 border-t border-surface-100">
        <span className="block text-sm font-medium text-surface-700">
          Next Steps{' '}
          <span className="text-surface-400 font-normal">({nextSteps.length})</span>
        </span>

        {nextSteps.length > 0 && (
          <ul className="space-y-2">
            {nextSteps.map((step) => (
              <li
                key={step.id}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-surface-50 border border-surface-200 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-surface-800 font-medium truncate">{step.description}</p>
                  {(step.assignee || step.dueDate) && (
                    <p className="text-surface-400 mt-0.5">
                      {step.assignee ? step.assignee.name : 'Unassigned'}
                      {step.dueDate ? ` · Due ${step.dueDate}` : ''}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveStep(step.id)}
                  aria-label={`Remove next step: ${step.description}`}
                  className="p-1 rounded hover:bg-red-50 text-red-600 flex-shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
          <input
            type="text"
            value={stepDesc}
            onChange={(e) => {
              setStepDesc(e.target.value);
              if (stepError) setStepError(null);
            }}
            placeholder="Add a clear next step for the receiver…"
            aria-label="Next step description"
            className="input sm:col-span-6 text-xs"
          />
          <select
            value={stepAssigneeId}
            onChange={(e) => setStepAssigneeId(e.target.value)}
            aria-label="Next step assignee"
            className="input sm:col-span-3 text-xs"
          >
            <option value="">Assignee…</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <input
            type="date"
            value={stepDueDate}
            onChange={(e) => setStepDueDate(e.target.value)}
            aria-label="Next step due date"
            className="input sm:col-span-2 text-xs"
          />
          <button
            type="button"
            onClick={handleAddStep}
            className="btn-secondary sm:col-span-1 px-2.5 py-2 text-xs"
            aria-label="Add next step"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        {stepError && <p className="text-xs text-red-600">{stepError}</p>}
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <label htmlFor="handover-notes" className="block text-sm font-medium text-surface-700">
          Handover Notes
        </label>
        <textarea
          id="handover-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Add any context, watch-outs or escalation contacts for the receiver…"
          className="input resize-none"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-100 flex-wrap">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" className={mode === 'create' ? 'btn-secondary' : 'btn-primary'}>
          {mode === 'create' ? 'Save Draft' : 'Save Changes'}
        </button>
        {onPublish && (
          <button
            type="button"
            onClick={handlePublishClick}
            className="btn-primary"
          >
            Publish Handover
          </button>
        )}
      </div>
    </form>
  );
}
