import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, AlertCircle, Sparkles } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { RiskGauge } from '../components/ui/RiskMeter';
import { RiskBadge, StatusBadge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { RiskFlagList } from '../components/risk/RiskFlagList';
import { TaskRow } from '../components/tasks/TaskRow';
import { useHandovers } from '../context/HandoverContext';

export function HandoverDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { handovers } = useHandovers();
  const handover = handovers.find((h) => h.id === id);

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

  return (
    <div className="flex flex-col h-full">
      <Header
        title={handover.title}
        subtitle={`Handover · ${handover.team}`}
        action={
          <Link to="/handovers" className="btn-secondary">
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">

          {/* Hero card */}
          <div className="card p-6">
            <div className="flex items-start gap-6">
              <RiskGauge score={handover.riskScore} level={handover.riskLevel} size={96} />

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-surface-900">{handover.title}</h2>
                    <div className="flex items-center gap-3 mt-2 text-sm text-surface-500">
                      <Avatar user={handover.fromUser} size="sm" />
                      <span>{handover.fromUser.name}</span>
                      <ArrowRight className="w-4 h-4 text-surface-400" />
                      <Avatar user={handover.toUser} size="sm" />
                      <span>{handover.toUser.name}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <RiskBadge level={handover.riskLevel} score={handover.riskScore} />
                    <StatusBadge status={handover.status} />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5 pt-5 border-t border-surface-100 text-xs">
                  <div>
                    <div className="text-surface-400 mb-1">Team</div>
                    <div className="font-medium text-surface-700">{handover.team}</div>
                  </div>
                  <div>
                    <div className="text-surface-400 mb-1">Scheduled</div>
                    <div className="font-medium text-surface-700 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(handover.scheduledFor).toLocaleDateString('en-GB', {
                        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-surface-400 mb-1">Tasks</div>
                    <div className="font-medium text-surface-700">{handover.tasks.length} tasks</div>
                  </div>
                  <div>
                    <div className="text-surface-400 mb-1">Acknowledged</div>
                    {handover.acknowledged ? (
                      <div className="font-medium text-green-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Yes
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
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Left column */}
            <div className="xl:col-span-2 space-y-6">

              {/* Summary */}
              <div className="card p-5 space-y-3">
                <h3 className="section-title">Handover Summary</h3>
                <p className="text-sm text-surface-700 leading-relaxed">{handover.summary}</p>
                {handover.notes && (
                  <div className="mt-3 pt-3 border-t border-surface-100">
                    <div className="text-xs text-surface-400 mb-1 font-medium">Notes</div>
                    <p className="text-sm text-surface-600 leading-relaxed">{handover.notes}</p>
                  </div>
                )}
              </div>

              {/* AI summary placeholder */}
              <div className="card p-5 border-dashed border-2 border-brand-200 bg-brand-50/40">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-brand-500" />
                  <h3 className="section-title text-brand-700">AI-Generated Summary</h3>
                  <span className="badge bg-brand-100 text-brand-600 text-xs">Coming in Phase 4</span>
                </div>
                <p className="text-sm text-brand-600 leading-relaxed">
                  When the Amplify backend and Amazon Bedrock integration are connected, an AI summary
                  will be generated here — highlighting the most critical risks, recommended actions
                  and the optimal handover order for the incoming team member.
                </p>
              </div>

              {/* Tasks */}
              <div className="space-y-3">
                <h3 className="section-title">Included Tasks</h3>
                {handover.tasks.map((task) => (
                  <TaskRow key={task.id} task={task} />
                ))}
              </div>
            </div>

            {/* Right column */}
            <div className="space-y-6">
              {/* Risk flags */}
              <div className="card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="section-title">Risk Flags</h3>
                  <span className="text-xs text-surface-400">{handover.riskFlags.length} flags</span>
                </div>
                <RiskFlagList flags={handover.riskFlags} />
              </div>

              {/* Next steps */}
              <div className="card p-5 space-y-3">
                <h3 className="section-title">Next Steps</h3>
                {handover.nextSteps.length === 0 ? (
                  <p className="text-sm text-surface-400">No next steps defined.</p>
                ) : (
                  <ul className="space-y-3">
                    {handover.nextSteps.map((step) => (
                      <li key={step.id} className={`flex gap-3 p-3 rounded-lg border ${step.completed ? 'bg-green-50 border-green-200' : 'bg-surface-50 border-surface-200'}`}>
                        <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 ${step.completed ? 'bg-green-500 border-green-500' : 'border-surface-300'}`}>
                          {step.completed && <CheckCircle2 className="w-full h-full text-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm ${step.completed ? 'line-through text-surface-400' : 'text-surface-700'}`}>
                            {step.description}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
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
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
