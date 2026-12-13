import type { ComponentType } from 'react';
import {
  UserX, CalendarX, Clock, ShieldAlert,
  FileX, RefreshCw, Layers, ArrowRightLeft,
  AlertCircle, ListChecks,
} from 'lucide-react';
import type { RiskFlag, RiskFlagType } from '../../types';

const FLAG_CONFIG: Record<RiskFlagType, {
  icon: ComponentType<{ className?: string }>;
  label: string;
  description: string;
}> = {
  no_owner:           { icon: UserX,          label: 'No Owner',              description: 'Task has no assigned owner — responsibility is unclear.'               },
  no_deadline:        { icon: CalendarX,       label: 'No Deadline',           description: 'Task has no due date — cannot be prioritised or tracked.'              },
  overdue:            { icon: Clock,           label: 'Overdue',               description: 'Past its deadline and not yet complete.'                               },
  unresolved_blocker: { icon: ShieldAlert,     label: 'Unresolved Blocker',    description: 'An active blocker is preventing progress.'                            },
  no_description:     { icon: FileX,           label: 'No Description',        description: 'Task lacks context — the next person cannot act on it.'               },
  stale:              { icon: RefreshCw,       label: 'Stale',                 description: 'No updates in over 7 days.'                                           },
  high_complexity:    { icon: Layers,          label: 'High Complexity',       description: 'Task spans multiple systems or owners and needs careful handover.'     },
  missing_handover:   { icon: ArrowRightLeft,  label: 'Missing Handover',      description: 'Task has not been included in any pending handover.'                  },
  unacknowledged:     { icon: AlertCircle,     label: 'Unacknowledged',        description: 'Handover has not been acknowledged by the incoming receiver.'         },
  missing_next_steps: { icon: ListChecks,      label: 'Missing Next Steps',    description: 'No follow-up next steps have been defined for the incoming owner.'     },
};

const severityBg: Record<string, string> = {
  low:      'bg-green-50  border-green-200',
  medium:   'bg-amber-50  border-amber-200',
  high:     'bg-red-50    border-red-200',
  critical: 'bg-purple-50 border-purple-200',
};

const severityIcon: Record<string, string> = {
  low:      'text-green-600',
  medium:   'text-amber-600',
  high:     'text-red-600',
  critical: 'text-purple-700',
};

const severityText: Record<string, string> = {
  low:      'text-green-800',
  medium:   'text-amber-800',
  high:     'text-red-800',
  critical: 'text-purple-900',
};

interface RiskFlagListProps {
  flags: RiskFlag[];
  compact?: boolean;
}

export function RiskFlagList({ flags, compact = false }: RiskFlagListProps) {
  if (flags.length === 0) {
    return (
      <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
        <span className="font-medium">No risk flags</span>
        <span className="text-green-600">— this task is in good shape.</span>
      </div>
    );
  }

  return (
    <ul className={compact ? 'space-y-2' : 'space-y-3'}>
      {flags.map((flag) => {
        const cfg = FLAG_CONFIG[flag.type];
        const Icon = cfg.icon;
        return (
          <li
            key={flag.id}
            className={`flex items-start gap-3 ${compact ? 'px-3 py-2' : 'px-4 py-3'} rounded-lg border ${severityBg[flag.severity]}`}
          >
            <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${severityIcon[flag.severity]}`} />
            <div>
              <div className={`text-xs font-semibold ${severityText[flag.severity]}`}>{cfg.label}</div>
              {!compact && (
                <div className={`text-xs mt-0.5 ${severityText[flag.severity]} opacity-80`}>
                  {flag.message || cfg.description}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
