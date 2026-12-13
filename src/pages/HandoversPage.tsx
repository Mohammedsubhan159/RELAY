import { useState } from 'react';
import type { ComponentType } from 'react';
import { Plus, ArrowRight, ArrowRightLeft, Clock, CheckCircle2, FileText, Archive, FileEdit, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { RiskGauge } from '../components/ui/RiskMeter';
import { RiskBadge, StatusBadge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { useHandovers } from '../context/hooks';
import type { HandoverStatus } from '../types';

const STATUS_TABS: { value: HandoverStatus | 'all'; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { value: 'all',            label: 'All',            icon: FileText     },
  { value: 'draft',          label: 'Draft',          icon: FileEdit     },
  { value: 'pending_review', label: 'Pending Review', icon: Clock        },
  { value: 'approved',       label: 'Approved',       icon: CheckCircle2 },
  { value: 'rejected',       label: 'Rejected',       icon: XCircle      },
  { value: 'archived',       label: 'Archived',       icon: Archive      },
];

export function HandoversPage() {
  const [activeTab, setActiveTab] = useState<HandoverStatus | 'all'>('all');
  const { handovers } = useHandovers();

  const filtered = handovers.filter(
    (h) => activeTab === 'all' || h.status === activeTab,
  );

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Handovers"
        subtitle={`${handovers.length} total · ${handovers.filter((h) => h.status === 'pending_review').length} pending review`}
        action={
          <Link to="/handovers/new" className="btn-primary">
            <Plus className="w-4 h-4" />
            Create Handover
          </Link>
        }
      />

      <div className="flex-1 overflow-y-auto">
        {/* Tabs */}
        <div className="border-b border-surface-200 bg-white px-6 overflow-x-auto">
          <div className="flex gap-1">
            {STATUS_TABS.map(({ value, label, icon: Icon }) => {
              const count = value === 'all'
                ? handovers.length
                : handovers.filter((h) => h.status === value).length;
              return (
                <button
                  key={value}
                  onClick={() => setActiveTab(value)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors duration-150 -mb-px ${
                    activeTab === value
                      ? 'border-brand-600 text-brand-700'
                      : 'border-transparent text-surface-500 hover:text-surface-700 hover:border-surface-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                  {count > 0 && (
                    <span className={`px-1.5 py-0.5 rounded-full text-xs font-medium ${
                      activeTab === value
                        ? 'bg-brand-100 text-brand-700'
                        : 'bg-surface-100 text-surface-500'
                    }`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6 space-y-4">
          {filtered.map((handover) => (
            <div key={handover.id} className="card-hover p-6 animate-fade-in">
              <div className="flex items-start gap-5">
                {/* Risk gauge */}
                <div className="flex-shrink-0">
                  <RiskGauge score={handover.riskScore} level={handover.riskLevel} size={72} />
                </div>

                {/* Main content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-surface-900">{handover.title}</h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-surface-500">{handover.team}</span>
                        <span className="text-surface-200">·</span>
                        <div className="flex items-center gap-1.5 text-xs text-surface-500">
                          <Avatar user={handover.fromUser} size="xs" />
                          <span>{handover.fromUser.name}</span>
                          <ArrowRight className="w-3 h-3 text-surface-400" />
                          <Avatar user={handover.toUser} size="xs" />
                          <span>{handover.toUser.name}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <RiskBadge level={handover.riskLevel} score={handover.riskScore} size="sm" />
                      <StatusBadge status={handover.status} />
                    </div>
                  </div>

                  {handover.summary ? (
                    <p className="text-sm text-surface-600 mt-3 line-clamp-2">{handover.summary}</p>
                  ) : (
                    <p className="text-xs text-surface-400 italic mt-3">No summary provided yet.</p>
                  )}

                  {handover.status === 'rejected' && handover.rejectionReason && (
                    <div className="mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                      <XCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>Rejected:</strong> {handover.rejectionReason}
                      </span>
                    </div>
                  )}

                  {/* Risk flags */}
                  {handover.riskFlags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {handover.riskFlags.slice(0, 3).map((flag) => (
                        <span
                          key={flag.id}
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                            flag.severity === 'critical' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                            flag.severity === 'high'     ? 'bg-red-50    text-red-700    border-red-200'    :
                            flag.severity === 'medium'   ? 'bg-amber-50  text-amber-700  border-amber-200'  :
                                                           'bg-green-50   text-green-700  border-green-200'
                          }`}
                        >
                          {flag.message}
                        </span>
                      ))}
                      {handover.riskFlags.length > 3 && (
                        <span className="text-xs text-surface-400">+{handover.riskFlags.length - 3} more</span>
                      )}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-surface-100">
                    <div className="flex items-center gap-4 text-xs text-surface-400 flex-wrap">
                      <span>{handover.tasks.length} {handover.tasks.length === 1 ? 'task' : 'tasks'}</span>
                      {handover.nextSteps.length > 0 && (
                        <>
                          <span>·</span>
                          <span>
                            {handover.nextSteps.filter((s) => s.completed).length}/
                            {handover.nextSteps.length} next steps
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(handover.scheduledFor).toLocaleDateString('en-GB', {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                        })}
                      </span>
                      {handover.acknowledged && (
                        <>
                          <span>·</span>
                          <span className="text-green-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Acknowledged
                          </span>
                        </>
                      )}
                    </div>
                    <Link
                      to={`/handovers/${handover.id}`}
                      className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
                    >
                      Open <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="card p-12 text-center space-y-3">
              <div className="w-12 h-12 bg-surface-100 rounded-xl flex items-center justify-center mx-auto">
                <ArrowRightLeft className="w-6 h-6 text-surface-400" />
              </div>
              <p className="text-surface-700 font-medium text-sm">No handovers found</p>
              <p className="text-surface-400 text-xs">No handovers in this category yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
