import type { ComponentType } from 'react';
import {
  CheckCircle2, XCircle, ArrowRightLeft,
  UserCheck, Calendar, Plus, ShieldAlert,
  Send, RotateCcw, Archive,
} from 'lucide-react';
import type { ActivityEvent } from '../../types';

const EVENT_CONFIG: Record<
  ActivityEvent['type'],
  { icon: ComponentType<{ className?: string }>; color: string; verb: string }
> = {
  task_created:       { icon: Plus,            color: 'text-brand-600 bg-brand-50',     verb: 'created task'         },
  task_completed:     { icon: CheckCircle2,    color: 'text-green-600 bg-green-50',     verb: 'completed'            },
  task_blocked:       { icon: XCircle,         color: 'text-red-600   bg-red-50',       verb: 'blocked'              },
  handover_created:   { icon: ArrowRightLeft,  color: 'text-brand-600 bg-brand-50',     verb: 'created handover'     },
  handover_published: { icon: Send,            color: 'text-brand-600 bg-brand-50',     verb: 'published handover'   },
  handover_approved:  { icon: CheckCircle2,    color: 'text-green-600 bg-green-50',     verb: 'acknowledged handover'},
  handover_rejected:  { icon: XCircle,         color: 'text-red-600   bg-red-50',       verb: 'rejected handover'    },
  handover_reopened:  { icon: RotateCcw,       color: 'text-amber-600 bg-amber-50',     verb: 'reopened handover'    },
  handover_archived:  { icon: Archive,         color: 'text-surface-600 bg-surface-100', verb: 'archived handover'    },
  risk_raised:        { icon: ShieldAlert,     color: 'text-red-600   bg-red-50',       verb: 'raised risk flag on'  },
  owner_assigned:     { icon: UserCheck,       color: 'text-brand-600 bg-brand-50',     verb: 'assigned owner to'    },
  deadline_set:       { icon: Calendar,        color: 'text-amber-600 bg-amber-50',     verb: 'set deadline on'      },
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 60)  return `${mins}m ago`;
  if (hours < 24)  return `${hours}h ago`;
  return `${days}d ago`;
}

interface ActivityFeedProps {
  events: ActivityEvent[];
}

export function ActivityFeed({ events }: ActivityFeedProps) {
  return (
    <div className="card p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">Activity</h2>
        <span className="text-xs text-surface-400">Today</span>
      </div>

      <ul className="space-y-4">
        {events.map((event, i) => {
          const cfg = EVENT_CONFIG[event.type];
          const Icon = cfg.icon;
          return (
            <li key={event.id} className="flex gap-3 animate-fade-in" style={{ animationDelay: `${i * 40}ms` }}>
              {/* Icon */}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
                <Icon className="w-3.5 h-3.5" />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm text-surface-700 leading-snug">
                  <span className="font-medium text-surface-900">{event.actor.name}</span>
                  {' '}
                  <span className="text-surface-500">{cfg.verb}</span>
                  {' '}
                  <span className="font-medium text-surface-900">{event.subject}</span>
                </p>
                {event.meta?.flag && (
                  <p className="text-xs text-surface-400 mt-0.5">{event.meta.flag}</p>
                )}
                <p className="text-xs text-surface-400 mt-1">{timeAgo(event.timestamp)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
