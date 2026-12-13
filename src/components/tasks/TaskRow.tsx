import { AlertCircle, ChevronRight, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RiskFlagType, Task } from '../../types';
import { StatusBadge, PriorityBadge } from '../ui/Badge';
import { AvatarGroup, Avatar } from '../ui/Avatar';
import { RiskMeter } from '../ui/RiskMeter';

interface TaskRowProps {
  task: Task;
}

const FLAG_LABELS: Record<RiskFlagType, string> = {
  no_owner: 'No Owner',
  no_deadline: 'No Deadline',
  overdue: 'Overdue',
  unresolved_blocker: 'Unresolved Blocker',
  no_description: 'No Description',
  stale: 'Stale',
  high_complexity: 'High Complexity',
  missing_handover: 'Missing Handover',
  unacknowledged: 'Unacknowledged',
  missing_next_steps: 'Missing Next Steps',
};

const FLAG_STYLES: Record<string, string> = {
  low: 'bg-green-50 text-green-700 border-green-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  high: 'bg-red-50 text-red-700 border-red-200',
  critical: 'bg-purple-50 text-purple-700 border-purple-200',
};

function formatDate(iso?: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function isPastDeadline(iso?: string) {
  if (!iso) return false;
  return new Date(iso) < new Date();
}

export function TaskRow({ task }: TaskRowProps) {
  const overdue =
    task.status !== 'completed' &&
    (task.status === 'overdue' || isPastDeadline(task.deadline));
  const openBlockers = task.blockers.filter((b) => !b.resolved).length;

  return (
    <div className="card-hover p-4 flex gap-4 items-start animate-fade-in">
      {/* Risk score column */}
      <div className="flex flex-col items-center gap-1 w-14 flex-shrink-0 pt-0.5">
        <span
          className={`text-lg font-bold tabular-nums leading-none ${
            task.riskLevel === 'critical' ? 'text-purple-600' :
            task.riskLevel === 'high'     ? 'text-red-600' :
            task.riskLevel === 'medium'   ? 'text-amber-600' :
                                            'text-green-600'
          }`}
        >
          {task.riskScore}
        </span>
        <RiskMeter score={task.riskScore} level={task.riskLevel} size="sm" />
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                to={`/tasks/${task.id}`}
                className="text-sm font-semibold text-surface-900 hover:text-brand-600 transition-colors"
              >
                {task.title}
              </Link>
              <PriorityBadge priority={task.priority} />
            </div>
            {task.description ? (
              <p className="text-xs text-surface-500 mt-1 line-clamp-1">{task.description}</p>
            ) : (
              <p className="text-xs text-amber-600 italic mt-1">No description provided</p>
            )}
          </div>
          <StatusBadge status={task.status} />
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-4 mt-3 flex-wrap">
          {/* Owner */}
          <div className="flex items-center gap-1.5 text-xs text-surface-500">
            {task.owner ? (
              <>
                <Avatar user={task.owner} size="xs" />
                <span>{task.owner.name}</span>
              </>
            ) : (
              <span className="flex items-center gap-1 text-red-600 font-medium">
                <AlertCircle className="w-3 h-3" /> Unassigned
              </span>
            )}
          </div>

          {/* Assignees */}
          {task.assignees.length > 1 && (
            <AvatarGroup users={task.assignees} max={3} size="xs" />
          )}

          {/* Deadline */}
          {task.deadline ? (
            <div className={`flex items-center gap-1 text-xs ${overdue ? 'text-red-600 font-medium' : 'text-surface-400'}`}>
              <Calendar className="w-3 h-3" />
              <span>{formatDate(task.deadline)}{overdue ? ' · Overdue' : ''}</span>
            </div>
          ) : (
            <span className="text-xs text-amber-600 font-medium flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> No deadline
            </span>
          )}

          {/* Blockers */}
          {openBlockers > 0 && (
            <span className="text-xs font-medium text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {openBlockers} blocker{openBlockers > 1 ? 's' : ''}
            </span>
          )}

          {/* Tags */}
          <div className="flex gap-1 flex-wrap">
            {task.tags.map((tag) => (
              <span key={tag} className="px-1.5 py-0.5 bg-surface-100 text-surface-500 rounded text-xs">
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Explainable risk flag pills */}
        {task.riskFlags.length > 0 && (
          <div className="flex gap-1.5 flex-wrap mt-2.5">
            {task.riskFlags.map((flag) => (
              <span
                key={flag.id}
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${FLAG_STYLES[flag.severity]}`}
              >
                {FLAG_LABELS[flag.type]}
              </span>
            ))}
          </div>
        )}
      </div>

      <Link
        to={`/tasks/${task.id}`}
        aria-label={`Open ${task.title}`}
        className="flex-shrink-0 p-1.5 hover:bg-surface-100 rounded-lg transition-colors mt-0.5"
      >
        <ChevronRight className="w-4 h-4 text-surface-400" />
      </Link>
    </div>
  );
}
