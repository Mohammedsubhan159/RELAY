import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  ListChecks,
  Pencil,
  Send,
  XCircle,
  RotateCcw,
  Archive,
  Plus,
  Trash2,
  X,
  Info,
} from 'lucide-react';
import { Header } from '../components/layout/Header';
import { RiskGauge } from '../components/ui/RiskMeter';
import { RiskBadge, StatusBadge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { RiskFlagList } from '../components/risk/RiskFlagList';
import { TaskRow } from '../components/tasks/TaskRow';
import { HandoverForm } from '../components/handovers/HandoverForm';
import { HandoverHistoryList } from '../components/handovers/HandoverHistoryList';
import { useHandovers, useTasks, useWorkspace } from '../context/hooks';
import { getHandoverFactorBreakdown } from '../lib/riskEngine';
import { validateRejectionReason } from '../lib/handoverActions';
import type { HandoverDraftInput } from '../lib/handoverActions';
import type { Handover } from '../types';

function deriveRecommendedActions(handover: Handover): string[] {
  const actions: string[] = [];
  const activeTasks = handover.tasks.filter((t) => t.status !== 'completed');

  const blocked = activeTasks.filter(
    (t) => t.status === 'blocked' || t.blockers.some((b) => !b.resolved),
  );
  if (blocked.length > 0) {
    actions.push(
      `Resolve open blockers on ${blocked.map((t) => `"${t.title}"`).join(', ')} before shift restart.`,
    );
  }

  const unowned = activeTasks.filter((t) => !t.owner);
  if (unowned.length > 0) {
    actions.push(
      `Assign a named technician/owner to ${unowned.map((t) => `"${t.title}"`).join(', ')}.`,
    );
  }

  const overdue = activeTasks.filter(
    (t) => t.status === 'overdue' || t.riskFlags.some((f) => f.type === 'overdue'),
  );
  if (overdue.length > 0) {
    actions.push(
      `Re-baseline or escalate overdue job${overdue.length > 1 ? 's' : ''}: ${overdue.map((t) => `"${t.title}"`).join(', ')}.`,
    );
  }

  if (handover.status !== 'archived' && handover.nextSteps.length === 0) {
    actions.push('Add concrete next steps so the incoming shift knows what to verify first.');
  }

  if (handover.status === 'pending_review' && !handover.acknowledged) {
    actions.push(`Confirm handover review and acknowledgement with ${handover.toUser.name}.`);
  }

  if (handover.status === 'draft') {
    actions.push('Review summary and attached jobs, then publish for receiver review.');
  }

  return actions;
}

export function HandoverDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    handovers,
    editHandover,
    publishHandover,
    acknowledgeHandover,
    rejectHandover,
    reopenHandover,
    archiveHandover,
    addNextStep,
    toggleNextStep,
    removeNextStep,
  } = useHandovers();
  const { tasks } = useTasks();
  const { users, currentUser } = useWorkspace();

  const handover = handovers.find((h) => h.id === id);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [rejectFormOpen, setRejectFormOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const [newStepDesc, setNewStepDesc] = useState('');
  const [newStepAssigneeId, setNewStepAssigneeId] = useState('');
  const [newStepDueDate, setNewStepDueDate] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);

  if (!handover) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Handover not found" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <p className="text-surface-500">This handover does not exist.</p>
            <Link to="/handovers" className="btn-secondary">
              <ArrowLeft className="w-4 h-4" /> Back to Handovers
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentHandover = handover;
  const isEditable =
    currentHandover.status === 'draft' || currentHandover.status === 'rejected';
  const isArchived = currentHandover.status === 'archived';
  const isAssignedReceiver = currentUser.id === currentHandover.toUser.id;

  function clearFeedback() {
    setActionError(null);
    setStatusNotice(null);
  }

  function handleSaveEdit(input: HandoverDraftInput) {
    const res = editHandover(currentHandover.id, input, currentUser);
    if (!res.ok) {
      setEditError(res.error);
      return;
    }
    setEditError(null);
    setEditModalOpen(false);
    setActionError(null);
    setStatusNotice('Handover draft updated and saved locally.');
  }

  function handlePublish() {
    clearFeedback();
    const res = publishHandover(currentHandover.id, currentUser);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setStatusNotice(
      'Handover published for review in this local workspace. Real multi-user notifications require a backend phase.',
    );
  }

  function handleAcknowledge() {
    clearFeedback();
    const res = acknowledgeHandover(currentHandover.id, currentUser);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setStatusNotice('Handover acknowledged and approved.');
  }

  function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateRejectionReason(rejectReason);
    if (err) {
      setRejectError(err);
      return;
    }
    clearFeedback();
    const res = rejectHandover(currentHandover.id, currentUser, rejectReason);
    if (!res.ok) {
      setRejectError(res.error);
      return;
    }
    setRejectFormOpen(false);
    setRejectReason('');
    setRejectError(null);
    setStatusNotice('Handover rejected with feedback.');
  }

  function handleReopen() {
    clearFeedback();
    const res = reopenHandover(currentHandover.id, currentUser);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setStatusNotice('Handover reopened as a draft for editing.');
  }

  function handleArchive() {
    clearFeedback();
    const res = archiveHandover(currentHandover.id, currentUser);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setStatusNotice('Handover archived.');
  }

  function handleAddNextStep(e: React.FormEvent) {
    e.preventDefault();
    const assignee = users.find((u) => u.id === newStepAssigneeId);
    const res = addNextStep(currentHandover.id, {
      description: newStepDesc,
      assignee,
      dueDate: newStepDueDate || undefined,
    });
    if (!res.ok) {
      setStepError(res.error);
      return;
    }
    setNewStepDesc('');
    setNewStepAssigneeId('');
    setNewStepDueDate('');
    setStepError(null);
  }

  function handleToggleStep(stepId: string) {
    const res = toggleNextStep(currentHandover.id, stepId);
    if (!res.ok) {
      setStepError(res.error);
    }
  }

  function handleRemoveStep(stepId: string) {
    const res = removeNextStep(currentHandover.id, stepId);
    if (!res.ok) {
      setStepError(res.error);
    }
  }

  const factors = getHandoverFactorBreakdown(currentHandover);
  const factorTotal = factors.reduce((sum, f) => sum + f.value, 0);
  const activeTaskCount = currentHandover.tasks.filter(
    (t) => t.status !== 'completed',
  ).length;
  const recommendedActions = deriveRecommendedActions(currentHandover);

  return (
    <div className="flex flex-col h-full">
      <Header
        title={currentHandover.title}
        subtitle={`Handover · ${currentHandover.team}`}
        action={
          <div className="flex items-center gap-2">
            {isEditable && (
              <button
                type="button"
                onClick={() => {
                  setEditError(null);
                  setEditModalOpen(true);
                }}
                className="btn-secondary"
              >
                <Pencil className="w-4 h-4" /> Edit
              </button>
            )}
            <Link to="/handovers" className="btn-secondary">
              <ArrowLeft className="w-4 h-4" /> Back
            </Link>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">

          {/* Action / status feedback banners */}
          {actionError && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{actionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss error"
                className="p-1 rounded hover:bg-red-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {statusNotice && (
            <div className="px-4 py-3 rounded-xl bg-brand-50 border border-brand-200 text-sm text-brand-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 flex-shrink-0 text-brand-600" />
                <span>{statusNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                aria-label="Dismiss notice"
                className="p-1 rounded hover:bg-brand-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Rejection reason banner */}
          {currentHandover.rejectionReason && (
            <div className="px-4 py-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-red-700">
                <span className="flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" />
                  {currentHandover.status === 'rejected'
                    ? 'Handover Rejected'
                    : 'Previous Rejection Feedback'}
                </span>
                {currentHandover.rejectedAt && (
                  <span>
                    {new Date(currentHandover.rejectedAt).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
              <p className="text-sm">{currentHandover.rejectionReason}</p>
            </div>
          )}

          {/* Hero card + Lifecycle action bar */}
          <div className="card p-6 space-y-5">
            <div className="flex items-start gap-6 flex-wrap sm:flex-nowrap">
              <RiskGauge
                score={currentHandover.riskScore}
                level={currentHandover.riskLevel}
                size={96}
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <h2 className="text-xl font-bold text-surface-900">
                      {currentHandover.title}
                    </h2>
                    <div className="flex items-center gap-3 mt-2 text-sm text-surface-500 flex-wrap">
                      <Avatar user={currentHandover.fromUser} size="sm" />
                      <span>{currentHandover.fromUser.name}</span>
                      <ArrowRight className="w-4 h-4 text-surface-400" />
                      <Avatar user={currentHandover.toUser} size="sm" />
                      <span>{currentHandover.toUser.name}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <RiskBadge
                      level={currentHandover.riskLevel}
                      score={currentHandover.riskScore}
                    />
                    <StatusBadge status={currentHandover.status} />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5 pt-5 border-t border-surface-100 text-xs">
                  <div>
                    <div className="text-surface-400 mb-1">Team</div>
                    <div className="font-medium text-surface-700">{currentHandover.team}</div>
                  </div>
                  <div>
                    <div className="text-surface-400 mb-1">Scheduled</div>
                    <div className="font-medium text-surface-700 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(currentHandover.scheduledFor).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-surface-400 mb-1">Tasks</div>
                    <div className="font-medium text-surface-700">
                      {currentHandover.tasks.length}{' '}
                      {currentHandover.tasks.length === 1 ? 'task' : 'tasks'}
                    </div>
                  </div>
                  <div>
                    <div className="text-surface-400 mb-1">Acknowledged</div>
                    {currentHandover.acknowledged ? (
                      <div className="font-medium text-green-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Yes
                        {currentHandover.acknowledgedAt &&
                          ` · ${new Date(currentHandover.acknowledgedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}
                      </div>
                    ) : (
                      <div className="font-medium text-amber-600 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Pending
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Lifecycle Actions Bar */}
            <div className="pt-4 border-t border-surface-100 flex items-center justify-between gap-4 flex-wrap">
              {currentHandover.status === 'draft' && (
                <>
                  <span className="text-xs text-surface-500">
                    {currentHandover.summary.trim() && currentHandover.tasks.length > 0
                      ? 'Draft ready to publish for receiver review.'
                      : 'Draft saved locally. Add a summary and at least one task before publishing.'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditError(null);
                        setEditModalOpen(true);
                      }}
                      className="btn-secondary"
                    >
                      <Pencil className="w-4 h-4" /> Edit Draft
                    </button>
                    <button
                      type="button"
                      onClick={handlePublish}
                      className="btn-primary"
                    >
                      <Send className="w-4 h-4" /> Publish Handover
                    </button>
                  </div>
                </>
              )}

              {currentHandover.status === 'pending_review' && (
                isAssignedReceiver ? (
                  <>
                    <span className="text-xs text-surface-600">
                      You are the assigned receiver ({currentHandover.toUser.name}). Review and acknowledge or reject this handover.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRejectError(null);
                          setRejectFormOpen((v) => !v);
                        }}
                        className="btn-secondary text-red-600 border-red-200 hover:bg-red-50"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                      <button
                        type="button"
                        onClick={handleAcknowledge}
                        className="btn-primary"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Acknowledge Handover
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="w-full flex items-start gap-2.5 text-xs text-surface-600 bg-surface-50 border border-surface-200 rounded-lg px-3.5 py-2.5">
                    <Info className="w-4 h-4 text-surface-400 flex-shrink-0 mt-0.5" />
                    <span>
                      Awaiting review from <strong>{currentHandover.toUser.name}</strong>. Signed in locally as{' '}
                      <strong>{currentUser.name}</strong> — receiver acknowledgement and rejection are restricted to{' '}
                      {currentHandover.toUser.name} in this local demo session (multi-user switching and authentication require a later phase).
                    </span>
                  </div>
                )
              )}

              {currentHandover.status === 'rejected' && (
                <>
                  <span className="text-xs text-surface-500">
                    Address the rejection feedback by editing, reopening as a draft, or republishing.
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditError(null);
                        setEditModalOpen(true);
                      }}
                      className="btn-secondary"
                    >
                      <Pencil className="w-4 h-4" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={handleReopen}
                      className="btn-secondary"
                    >
                      <RotateCcw className="w-4 h-4" /> Reopen as Draft
                    </button>
                    <button
                      type="button"
                      onClick={handlePublish}
                      className="btn-primary"
                    >
                      <Send className="w-4 h-4" /> Republish
                    </button>
                  </div>
                </>
              )}

              {currentHandover.status === 'approved' && (
                <>
                  <span className="text-xs text-green-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Handover acknowledged by {currentHandover.toUser.name}. Archive once transition follow-ups are complete.
                  </span>
                  <button
                    type="button"
                    onClick={handleArchive}
                    className="btn-secondary"
                  >
                    <Archive className="w-4 h-4" /> Archive Handover
                  </button>
                </>
              )}

              {isArchived && (
                <span className="text-xs text-surface-500 flex items-center gap-1.5">
                  <Archive className="w-4 h-4" />
                  Archived — this handover record is locked for audit history.
                </span>
              )}
            </div>

            {/* Inline rejection reason form (only shown to assigned receiver) */}
            {rejectFormOpen && isAssignedReceiver && currentHandover.status === 'pending_review' && (
              <form
                onSubmit={handleRejectSubmit}
                noValidate
                className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-3"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="rejection-reason"
                    className="block text-xs font-semibold text-red-800"
                  >
                    Rejection Reason <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="rejection-reason"
                    value={rejectReason}
                    onChange={(e) => {
                      setRejectReason(e.target.value);
                      if (rejectError) setRejectError(null);
                    }}
                    rows={2}
                    placeholder="Explain what is missing or blocked before you can accept this handover…"
                    className="input bg-white text-sm resize-none"
                    required
                  />
                  {rejectError && (
                    <p className="text-xs text-red-700">{rejectError}</p>
                  )}
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectFormOpen(false);
                      setRejectError(null);
                    }}
                    className="btn-ghost text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn bg-red-600 text-white hover:bg-red-700 text-xs px-3 py-1.5"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Left column */}
            <div className="xl:col-span-2 space-y-6">

              {/* Summary */}
              <div className="card p-5 space-y-3">
                <h3 className="section-title">Handover Summary</h3>
                {currentHandover.summary ? (
                  <p className="text-sm text-surface-700 leading-relaxed">
                    {currentHandover.summary}
                  </p>
                ) : (
                  <p className="text-sm text-amber-600 italic">
                    No summary provided yet — edit draft before publishing.
                  </p>
                )}
                {currentHandover.notes && (
                  <div className="mt-3 pt-3 border-t border-surface-100">
                    <div className="text-xs text-surface-400 mb-1 font-medium">Notes</div>
                    <p className="text-sm text-surface-600 leading-relaxed">
                      {currentHandover.notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Deterministic Recommended Next Actions */}
              <div className="card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ListChecks className="w-4 h-4 text-brand-600" />
                    <h3 className="section-title">Recommended Actions</h3>
                  </div>
                  <span className="text-xs text-surface-400">Rule-based</span>
                </div>
                {recommendedActions.length === 0 ? (
                  <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3.5 py-2.5">
                    All operational checks look clean — no immediate risk-mitigation actions required.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {recommendedActions.map((action) => (
                      <li
                        key={action}
                        className="flex items-start gap-2.5 text-sm text-surface-700 bg-surface-50 border border-surface-200 rounded-lg px-3.5 py-2.5"
                      >
                        <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                        <span>{action}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Tasks */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="section-title">
                    Included Tasks ({currentHandover.tasks.length})
                  </h3>
                  {isEditable && (
                    <button
                      type="button"
                      onClick={() => setEditModalOpen(true)}
                      className="text-xs font-medium text-brand-600 hover:text-brand-700"
                    >
                      Manage tasks
                    </button>
                  )}
                </div>
                {currentHandover.tasks.length === 0 ? (
                  <div className="card p-6 text-center text-sm text-surface-400">
                    No tasks attached to this handover yet.
                  </div>
                ) : (
                  currentHandover.tasks.map((task) => (
                    <TaskRow key={task.id} task={task} />
                  ))
                )}
              </div>

              {/* Status History */}
              <div className="card p-5 space-y-3">
                <h3 className="section-title">Status History</h3>
                <HandoverHistoryList entries={currentHandover.statusHistory} />
              </div>
            </div>

            {/* Right column */}
            <div className="space-y-6">
              {/* Handover risk breakdown */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="section-title">Risk Breakdown</h3>
                  <RiskBadge
                    level={currentHandover.riskLevel}
                    score={currentHandover.riskScore}
                    size="sm"
                  />
                </div>
                <p className="text-xs text-surface-500 leading-relaxed">
                  Derived from {activeTaskCount} active task{activeTaskCount !== 1 ? 's' : ''} and handover governance signals without double-counting or averaging down critical items.
                </p>
                <div className="space-y-3">
                  {factors.map((f) => (
                    <div key={f.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className={`font-medium ${f.value > 0 ? 'text-surface-700' : 'text-surface-400'}`}>
                          {f.label}
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-surface-400 text-right truncate">{f.description}</span>
                          <span className={`font-bold tabular-nums flex-shrink-0 ${f.value > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {f.value > 0 ? `+${f.value}` : '0'}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-surface-100 rounded-full overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full transition-all duration-500 ${f.value > 0 ? 'bg-red-400' : 'bg-green-400'}`}
                          style={{ width: `${(f.value / f.weight) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-surface-100 text-xs">
                  <span className="font-semibold text-surface-700">Total</span>
                  <span className="font-bold text-surface-900 tabular-nums">{factorTotal} / 100</span>
                </div>
              </div>

              {/* Risk flags */}
              <div className="card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="section-title">Risk Flags</h3>
                  <span className="text-xs text-surface-400">{currentHandover.riskFlags.length} flags</span>
                </div>
                <RiskFlagList flags={currentHandover.riskFlags} />
              </div>

              {/* Interactive Next steps */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="section-title">Next Steps</h3>
                  <span className="text-xs text-surface-400">
                    {currentHandover.nextSteps.filter((s) => s.completed).length}/
                    {currentHandover.nextSteps.length} done
                  </span>
                </div>

                {!isArchived && (
                  <form onSubmit={handleAddNextStep} noValidate className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newStepDesc}
                        onChange={(e) => {
                          setNewStepDesc(e.target.value);
                          if (stepError) setStepError(null);
                        }}
                        placeholder="Add a next step…"
                        aria-label="New next step description"
                        className="input flex-1 text-xs"
                      />
                      <button
                        type="submit"
                        className="btn-secondary px-2.5 py-1.5 text-xs flex-shrink-0"
                        aria-label="Add next step"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newStepAssigneeId}
                        onChange={(e) => setNewStepAssigneeId(e.target.value)}
                        aria-label="Next step assignee"
                        className="input text-xs py-1.5"
                      >
                        <option value="">Assignee…</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={newStepDueDate}
                        onChange={(e) => setNewStepDueDate(e.target.value)}
                        aria-label="Next step due date"
                        className="input text-xs py-1.5"
                      />
                    </div>
                    {stepError && <p className="text-xs text-red-600">{stepError}</p>}
                  </form>
                )}

                {currentHandover.nextSteps.length === 0 ? (
                  <p className="text-sm text-surface-400">No next steps defined.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {currentHandover.nextSteps.map((step) => (
                      <li
                        key={step.id}
                        className={`flex items-start gap-2.5 p-3 rounded-lg border ${
                          step.completed
                            ? 'bg-green-50 border-green-200'
                            : 'bg-surface-50 border-surface-200'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isArchived}
                          onClick={() => handleToggleStep(step.id)}
                          aria-label={
                            step.completed
                              ? `Mark "${step.description}" incomplete`
                              : `Mark "${step.description}" complete`
                          }
                          className={`w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-colors ${
                            step.completed
                              ? 'bg-green-500 border-green-500'
                              : 'border-surface-300 bg-white hover:border-brand-500'
                          } ${isArchived ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
                        >
                          {step.completed && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm ${step.completed ? 'line-through text-surface-400' : 'text-surface-700'}`}>
                            {step.description}
                          </p>
                          <div className="flex items-center flex-wrap gap-2 mt-1">
                            {step.assignee && (
                              <div className="flex items-center gap-1 text-xs text-surface-400">
                                <Avatar user={step.assignee} size="xs" />
                                {step.assignee.name}
                              </div>
                            )}
                            {step.dueDate && (
                              <span className="text-xs text-surface-400">
                                · Due {new Date(step.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                              </span>
                            )}
                          </div>
                        </div>
                        {!isArchived && (
                          <button
                            type="button"
                            onClick={() => handleRemoveStep(step.id)}
                            aria-label={`Remove next step: ${step.description}`}
                            className="p-1 rounded hover:bg-red-50 text-surface-400 hover:text-red-600 flex-shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Draft/Rejected Modal */}
      {editModalOpen && isEditable && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setEditModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-handover-title"
        >
          <div
            className="bg-white rounded-xl border border-surface-200 shadow-panel w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-surface-200 flex-shrink-0 bg-white">
              <h2 id="edit-handover-title" className="text-base font-semibold text-surface-900">
                Edit Handover
              </h2>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-surface-100 text-surface-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-white">
              <HandoverForm
                mode="edit"
                fromUser={currentHandover.fromUser}
                users={users}
                availableTasks={tasks}
                initialValues={{
                  title: currentHandover.title,
                  toUserId: currentHandover.toUser.id,
                  team: currentHandover.team,
                  summary: currentHandover.summary,
                  notes: currentHandover.notes,
                  taskIds: currentHandover.tasks.map((t) => t.id),
                  nextSteps: currentHandover.nextSteps,
                }}
                submitError={editError}
                onCancel={() => setEditModalOpen(false)}
                onSaveDraft={handleSaveEdit}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
