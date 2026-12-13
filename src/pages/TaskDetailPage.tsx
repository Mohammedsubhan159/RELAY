import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Calendar, User, Tag, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import { Avatar, AvatarGroup } from '../components/ui/Avatar';
import { RiskBreakdown } from '../components/risk/RiskBreakdown';
import { RiskFlagList } from '../components/risk/RiskFlagList';
import { MOCK_TASKS } from '../data/mock';

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const task = MOCK_TASKS.find((t) => t.id === id);

  if (!task) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Task not found" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <p className="text-surface-500">This task does not exist in the mock dataset.</p>
            <Link to="/tasks" className="btn-secondary">
              <ArrowLeft className="w-4 h-4" /> Back to Tasks
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        title={task.title}
        subtitle={`Task · ${task.id}`}
        action={
          <Link to="/tasks" className="btn-secondary">
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Left column */}
          <div className="xl:col-span-2 space-y-6">

            {/* Summary card */}
            <div className="card p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-lg font-semibold text-surface-900">{task.title}</h2>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <PriorityBadge priority={task.priority} />
                  <StatusBadge status={task.status} />
                </div>
              </div>

              <p className="text-sm text-surface-600 leading-relaxed">{task.description}</p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-surface-100">
                <div>
                  <div className="text-xs text-surface-400 mb-1 flex items-center gap-1">
                    <User className="w-3 h-3" /> Owner
                  </div>
                  {task.owner ? (
                    <div className="flex items-center gap-1.5">
                      <Avatar user={task.owner} size="xs" />
                      <span className="text-xs font-medium text-surface-700">{task.owner.name}</span>
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Unassigned
                    </span>
                  )}
                </div>

                <div>
                  <div className="text-xs text-surface-400 mb-1 flex items-center gap-1">
                    <User className="w-3 h-3" /> Assignees
                  </div>
                  {task.assignees.length > 0
                    ? <AvatarGroup users={task.assignees} max={4} size="xs" />
                    : <span className="text-xs text-surface-400">None</span>
                  }
                </div>

                <div>
                  <div className="text-xs text-surface-400 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Deadline
                  </div>
                  {task.deadline ? (
                    <span className="text-xs font-medium text-surface-700">
                      {new Date(task.deadline).toLocaleDateString('en-GB', {
                        day: 'numeric', month: 'short', year: 'numeric',
                      })}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-amber-500 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Not set
                    </span>
                  )}
                </div>

                <div>
                  <div className="text-xs text-surface-400 mb-1 flex items-center gap-1">
                    <Tag className="w-3 h-3" /> Tags
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {task.tags.map((tag) => (
                      <span key={tag} className="px-1.5 py-0.5 bg-surface-100 text-surface-500 rounded text-xs">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Blockers */}
            <div className="card p-5 space-y-3">
              <h3 className="section-title">Blockers</h3>
              {task.blockers.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>No blockers — this task is unblocked.</span>
                </div>
              ) : (
                <ul className="space-y-3">
                  {task.blockers.map((b) => (
                    <li
                      key={b.id}
                      className={`px-4 py-3 rounded-lg border ${b.resolved ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}
                    >
                      <div className="flex items-start gap-3">
                        {b.resolved
                          ? <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                          : <AlertCircle  className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />}
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium ${b.resolved ? 'text-green-800' : 'text-red-800'}`}>
                            {b.description}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-xs text-surface-400">
                            <Avatar user={b.raisedBy} size="xs" />
                            <span>Raised by {b.raisedBy.name}</span>
                            <span>·</span>
                            <span>{new Date(b.raisedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                            {b.resolved && <span className="text-green-600 font-medium ml-1">Resolved</span>}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Risk flags */}
            <div className="card p-5 space-y-3">
              <h3 className="section-title">Risk Flags</h3>
              <RiskFlagList flags={task.riskFlags} />
            </div>
          </div>

          {/* Right column — risk breakdown */}
          <div className="space-y-6">
            <RiskBreakdown task={task} />

            {/* Timestamps */}
            <div className="card p-5 space-y-3">
              <h3 className="section-title text-sm">Timeline</h3>
              <div className="space-y-2 text-xs text-surface-500">
                <div className="flex justify-between">
                  <span>Created</span>
                  <span className="font-medium text-surface-700">
                    {new Date(task.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Last updated</span>
                  <span className="font-medium text-surface-700">
                    {new Date(task.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                {task.deadline && (
                  <div className="flex justify-between">
                    <span>Deadline</span>
                    <span className="font-medium text-surface-700">
                      {new Date(task.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
