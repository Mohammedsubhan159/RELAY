import { ArrowRight, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Handover } from '../../types';
import { RiskBadge, StatusBadge } from '../ui/Badge';
import { RiskGauge } from '../ui/RiskMeter';
import { Avatar } from '../ui/Avatar';

interface HandoverSummaryCardProps {
  handover: Handover;
}

export function HandoverSummaryCard({ handover }: HandoverSummaryCardProps) {
  return (
    <div className="card p-5 animate-fade-in">
      <div className="flex items-start gap-4">
        <RiskGauge score={handover.riskScore} level={handover.riskLevel} size={64} />

        <div className="flex-1 min-w-0">
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-surface-900 leading-snug">{handover.title}</h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              <RiskBadge level={handover.riskLevel} score={handover.riskScore} size="sm" />
              <StatusBadge status={handover.status} />
            </div>
          </div>

          <div className="flex items-center gap-2 mt-2 text-xs text-surface-500">
            <Avatar user={handover.fromUser} size="xs" />
            <span>{handover.fromUser.name}</span>
            <ArrowRight className="w-3 h-3" />
            <Avatar user={handover.toUser} size="xs" />
            <span>{handover.toUser.name}</span>
          </div>

          <div className="flex items-center gap-1 mt-2 text-xs text-surface-400">
            <Clock className="w-3 h-3" />
            <span>
              {new Date(handover.scheduledFor).toLocaleDateString('en-GB', {
                day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
              })}
            </span>
          </div>

          <p className="text-xs text-surface-500 mt-3 line-clamp-2">{handover.summary}</p>

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-surface-100">
            <span className="text-xs text-surface-400">
              {handover.tasks.length} {handover.tasks.length === 1 ? 'task' : 'tasks'}
            </span>
            <Link
              to={`/handovers/${handover.id}`}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
            >
              View <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
