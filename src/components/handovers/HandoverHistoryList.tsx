import type { ComponentType } from 'react';
import {
  Archive,
  CheckCircle2,
  FileEdit,
  Plus,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import type { HandoverHistoryAction, HandoverHistoryEntry } from '../../types';
import { Avatar } from '../ui/Avatar';

const ACTION_CONFIG: Record<
  HandoverHistoryAction,
  { icon: ComponentType<{ className?: string }>; label: string; badgeClass: string }
> = {
  created:      { icon: Plus,         label: 'Created draft',         badgeClass: 'bg-surface-100 text-surface-700' },
  edited:       { icon: FileEdit,     label: 'Edited draft',          badgeClass: 'bg-surface-100 text-surface-700' },
  published:    { icon: Send,         label: 'Published for review',  badgeClass: 'bg-brand-50 text-brand-700'     },
  acknowledged: { icon: CheckCircle2, label: 'Acknowledged',          badgeClass: 'bg-green-50 text-green-700'     },
  rejected:     { icon: XCircle,      label: 'Rejected',              badgeClass: 'bg-red-50 text-red-700'         },
  reopened:     { icon: RotateCcw,    label: 'Reopened as draft',     badgeClass: 'bg-amber-50 text-amber-700'     },
  archived:     { icon: Archive,      label: 'Archived',              badgeClass: 'bg-surface-100 text-surface-600' },
};

interface HandoverHistoryListProps {
  entries?: HandoverHistoryEntry[];
}

export function HandoverHistoryList({ entries }: HandoverHistoryListProps) {
  if (!entries || entries.length === 0) {
    return (
      <p className="text-sm text-surface-400">No status history recorded yet.</p>
    );
  }

  const ordered = [...entries].reverse();

  return (
    <ul className="space-y-3">
      {ordered.map((entry) => {
        const cfg = ACTION_CONFIG[entry.action];
        const Icon = cfg.icon;
        return (
          <li
            key={entry.id}
            className="flex items-start gap-3 p-3 rounded-lg bg-surface-50 border border-surface-200"
          >
            <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${cfg.badgeClass}`}>
              <Icon className="w-3.5 h-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-surface-800">{cfg.label}</span>
                <span className="text-xs text-surface-400">
                  {new Date(entry.timestamp).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-surface-500">
                <Avatar user={entry.actor} size="xs" />
                <span>{entry.actor.name}</span>
              </div>
              {entry.note && (
                <p className="mt-1.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                  {entry.note}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
