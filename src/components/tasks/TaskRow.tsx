import { AlertCircle, ChevronRight, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Task } from '../../types';
import { StatusBadge, PriorityBadge, RiskBadge } from '../ui/Badge';
import { AvatarGroup, Avatar } from '../ui/Avatar';
import { RiskMeter } from '../ui/RiskMeter';

interface TaskRowProps {
  task: Task;
}

function formatDate(iso?: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function isOverdue(iso?: string) {
  if (!iso) return false;
  return new Date(iso) < new Date();
}

export function TaskRow({ task }: TaskRowProps) {
  const overdue = isOverdue(task.deadline) && task.status !== 'completed';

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
              <span className="text-sm font-semibold text-surface-900">{task.title}</span>
              <PriorityBadge priority={task.priority} />
            </div>
            <p className="text-xs text-surface-500 mt-1 line-clamp-1">{task.description}</p>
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
              <span className="flex items-center gap-1 text-red-500 font-medium">
                <AlertCircle className="w-3 h-3" /> No owner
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
          {task.blockers.some((b) => !b.resolved) && (
            <span className="text-xs font-medium text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {task.blockers.filter((b) => !b.resolved).length} blocker
              {task.blockers.filter((b) => !b.resolved).length > 1 ? 's' : ''}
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

        {/* Risk flags */}
        {task.riskFlags.length > 0 && (
          <div className="flex gap-1.5 flex-wrap mt-2">
            {task.riskFlags.map((flag) => (
              <RiskBadge key={flag.id} level={flag.severity} size="sm" />
            ))}
          </div>
        )}
      </div>

      <Link to={`/tasks/${task.id}`} className="flex-shrink-0 p-1 hover:bg-surface-100 rounded-lg transition-colors mt-0.5">
        <ChevronRight className="w-4 h-4 text-surface-400" />
      </Link>
    </div>
  );
}
