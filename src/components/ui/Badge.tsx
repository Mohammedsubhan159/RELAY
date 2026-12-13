import type { RiskLevel, TaskStatus, Priority, HandoverStatus } from '../../types';

// ─── Risk Badge ───────────────────────────────────────────────────────────────

interface RiskBadgeProps {
  level: RiskLevel;
  score?: number;
  size?: 'sm' | 'md';
}

const riskConfig: Record<RiskLevel, { label: string; classes: string; dotClass: string }> = {
  low:      { label: 'Low Risk',      classes: 'bg-green-50  text-green-700  border border-green-200',   dotClass: 'bg-green-500'   },
  medium:   { label: 'Medium Risk',   classes: 'bg-amber-50  text-amber-700  border border-amber-200',   dotClass: 'bg-amber-500'   },
  high:     { label: 'High Risk',     classes: 'bg-red-50    text-red-700    border border-red-200',      dotClass: 'bg-red-500'     },
  critical: { label: 'Critical Risk', classes: 'bg-purple-50 text-purple-700 border border-purple-200',  dotClass: 'bg-purple-600'  },
};

export function RiskBadge({ level, score, size = 'md' }: RiskBadgeProps) {
  const cfg = riskConfig[level];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${cfg.classes} ${size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dotClass}`} />
      {cfg.label}{score !== undefined ? ` · ${score}` : ''}
    </span>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

interface StatusBadgeProps {
  status: TaskStatus | HandoverStatus;
}

const statusConfig: Record<string, { label: string; classes: string }> = {
  not_started:     { label: 'Not Started',     classes: 'bg-surface-100 text-surface-600 border border-surface-200' },
  in_progress:     { label: 'In Progress',     classes: 'bg-blue-50    text-blue-700    border border-blue-200'    },
  blocked:         { label: 'Blocked',         classes: 'bg-red-50     text-red-700     border border-red-200'     },
  completed:       { label: 'Completed',       classes: 'bg-green-50   text-green-700   border border-green-200'   },
  overdue:         { label: 'Overdue',         classes: 'bg-orange-50  text-orange-700  border border-orange-200'  },
  draft:           { label: 'Draft',           classes: 'bg-surface-100 text-surface-600 border border-surface-200' },
  pending_review:  { label: 'Pending Review',  classes: 'bg-amber-50   text-amber-700   border border-amber-200'   },
  approved:        { label: 'Approved',        classes: 'bg-green-50   text-green-700   border border-green-200'   },
  rejected:        { label: 'Rejected',        classes: 'bg-red-50     text-red-700     border border-red-200'     },
  archived:        { label: 'Archived',        classes: 'bg-surface-100 text-surface-500 border border-surface-200' },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const cfg = statusConfig[status] ?? { label: status, classes: 'bg-surface-100 text-surface-600 border border-surface-200' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

// ─── Priority Badge ───────────────────────────────────────────────────────────

interface PriorityBadgeProps {
  priority: Priority;
}

const priorityConfig: Record<Priority, { label: string; classes: string }> = {
  low:    { label: 'Low',    classes: 'bg-surface-100 text-surface-500' },
  medium: { label: 'Medium', classes: 'bg-blue-50    text-blue-600'    },
  high:   { label: 'High',   classes: 'bg-orange-50  text-orange-600'  },
  urgent: { label: 'Urgent', classes: 'bg-red-50     text-red-600'     },
};

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  const cfg = priorityConfig[priority];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}
