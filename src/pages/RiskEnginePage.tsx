import { useState } from 'react';
import { ShieldAlert, TrendingUp, AlertTriangle, CheckCircle2, Info, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { RiskGauge, RiskMeter } from '../components/ui/RiskMeter';
import { RiskBadge } from '../components/ui/Badge';
import { useHandovers, useTasks } from '../context/hooks';
import {
  HANDOVER_RISK_WEIGHT_DOCS,
  TASK_RISK_WEIGHT_DOCS,
  scoreToRiskLevel,
} from '../lib/riskEngine';
import type { RiskLevel } from '../types';

const LEVEL_ORDER: RiskLevel[] = ['critical', 'high', 'medium', 'low'];

export function RiskEnginePage() {
  const [selectedLevel, setSelectedLevel] = useState<RiskLevel | 'all'>('all');
  const { tasks } = useTasks();
  const { handovers } = useHandovers();

  const sortedTasks = [...tasks].sort((a, b) => b.riskScore - a.riskScore);

  const filtered = sortedTasks.filter(
    (t) => selectedLevel === 'all' || t.riskLevel === selectedLevel,
  );

  const counts: Record<RiskLevel, number> = {
    critical: tasks.filter((t) => t.riskLevel === 'critical').length,
    high:     tasks.filter((t) => t.riskLevel === 'high').length,
    medium:   tasks.filter((t) => t.riskLevel === 'medium').length,
    low:      tasks.filter((t) => t.riskLevel === 'low').length,
  };

  const avgScore =
    tasks.length > 0
      ? Math.round(tasks.reduce((s, t) => s + t.riskScore, 0) / tasks.length)
      : 0;

  const activeHandovers = handovers.filter((h) => h.status !== 'archived');
  const topHandover = [...(activeHandovers.length > 0 ? activeHandovers : handovers)]
    .sort((a, b) => b.riskScore - a.riskScore)[0];

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Risk Engine"
        subtitle="Handover risk analysis and prioritisation"
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* Overview cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {LEVEL_ORDER.map((level) => {
            const colorMap = {
              critical: 'bg-purple-50 border-purple-200 text-purple-700',
              high:     'bg-red-50    border-red-200    text-red-700',
              medium:   'bg-amber-50  border-amber-200  text-amber-700',
              low:      'bg-green-50  border-green-200  text-green-700',
            };
            return (
              <button
                key={level}
                onClick={() => setSelectedLevel(selectedLevel === level ? 'all' : level)}
                className={`card p-5 text-left transition-all duration-150 hover:shadow-card-hover ${
                  selectedLevel === level ? `border-2 ${colorMap[level]}` : ''
                }`}
              >
                <div className="text-3xl font-bold tabular-nums">{counts[level]}</div>
                <div className="mt-1 text-sm font-medium capitalize">{level} risk</div>
                <div className="mt-3">
                  <RiskMeter
                    score={tasks.length > 0 && counts[level] > 0 ? (counts[level] / tasks.length) * 100 : 0}
                    level={level}
                    size="sm"
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Task risk table */}
          <div className="xl:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="section-title flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-500" />
                Task Risk Scores
                {selectedLevel !== 'all' && (
                  <span className="text-xs font-normal text-surface-400 ml-1">
                    — filtered by {selectedLevel}
                  </span>
                )}
              </h2>
              {selectedLevel !== 'all' && (
                <button
                  onClick={() => setSelectedLevel('all')}
                  className="text-xs text-brand-600 hover:text-brand-700 font-medium"
                >
                  Clear filter
                </button>
              )}
            </div>

            {filtered.length > 0 ? (
              <div className="card overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface-50 border-b border-surface-200">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wide">Task</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wide w-28">Risk Score</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wide">Level</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wide hidden md:table-cell">Flags</th>
                      <th className="w-16" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-100">
                    {filtered.map((task, i) => (
                      <tr key={task.id} className="hover:bg-surface-50 transition-colors" style={{ animationDelay: `${i * 30}ms` }}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-surface-900 text-sm">{task.title}</div>
                          <div className="text-xs text-surface-400 mt-0.5">
                            {task.owner ? task.owner.name : <span className="text-red-500">No owner</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 w-28">
                          <div className="flex items-center gap-2">
                            <span className={`text-sm font-bold tabular-nums ${
                              task.riskLevel === 'critical' ? 'text-purple-700' :
                              task.riskLevel === 'high'     ? 'text-red-700' :
                              task.riskLevel === 'medium'   ? 'text-amber-700' :
                                                              'text-green-700'
                            }`}>
                              {task.riskScore}
                            </span>
                            <div className="flex-1">
                              <RiskMeter score={task.riskScore} level={task.riskLevel} size="sm" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <RiskBadge level={task.riskLevel} score={task.riskScore} size="sm" />
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <span className="text-xs text-surface-500">{task.riskFlags.length} flag{task.riskFlags.length !== 1 ? 's' : ''}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/tasks/${task.id}`}
                            className="text-xs text-brand-600 hover:text-brand-700 font-medium"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="card p-10 text-center space-y-3">
                <div className="w-11 h-11 bg-surface-100 rounded-xl flex items-center justify-center mx-auto">
                  <SearchX className="w-5 h-5 text-surface-400" />
                </div>
                <p className="text-sm font-medium text-surface-700">
                  No tasks at <span className="capitalize">{selectedLevel}</span> risk level
                </p>
                <button
                  onClick={() => setSelectedLevel('all')}
                  className="btn-ghost text-xs"
                >
                  Show all tasks
                </button>
              </div>
            )}
          </div>

          {/* Right column */}
          <div className="space-y-5">

            {/* Average score */}
            <div className="card p-5 space-y-4">
              <h3 className="section-title flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-surface-500" />
                Team Overview
              </h3>
              <div className="flex items-center gap-4">
                <RiskGauge
                  score={avgScore}
                  level={scoreToRiskLevel(avgScore)}
                  size={72}
                />
                <div>
                  <div className="text-2xl font-bold text-surface-900">{avgScore}</div>
                  <div className="text-xs text-surface-400">Average risk score</div>
                  <div className="text-xs text-surface-400 mt-1">{tasks.length} tasks tracked</div>
                </div>
              </div>
            </div>

            {/* Highest risk handover */}
            {topHandover ? (
              <div className="card p-5 space-y-3">
                <h3 className="section-title flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  Highest Risk Handover
                </h3>
                <div className="flex items-center gap-3">
                  <RiskGauge score={topHandover.riskScore} level={topHandover.riskLevel} size={60} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-surface-900">{topHandover.title}</div>
                    <div className="mt-1">
                      <RiskBadge level={topHandover.riskLevel} score={topHandover.riskScore} size="sm" />
                    </div>
                  </div>
                </div>
                {topHandover.riskFlags.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-surface-100">
                    <div className="text-xs font-semibold text-surface-600">Recommended Next Actions</div>
                    <ul className="space-y-1 text-xs text-surface-500 list-disc pl-4">
                      {topHandover.riskFlags.slice(0, 3).map((flag) => (
                        <li key={flag.id}>{flag.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <Link
                  to={`/handovers/${topHandover.id}`}
                  className="btn-secondary w-full justify-center text-xs"
                >
                  Review handover
                </Link>
              </div>
            ) : (
              <div className="card p-5 space-y-2 text-center">
                <p className="text-sm font-medium text-surface-700">No handovers tracked</p>
                <p className="text-xs text-surface-400">Create a handover to evaluate package risk.</p>
              </div>
            )}

            {/* Scoring methodology */}
            <div className="card p-5 space-y-4">
              <h3 className="section-title flex items-center gap-2">
                <Info className="w-4 h-4 text-brand-500" />
                Scoring Methodology
              </h3>
              <p className="text-xs text-surface-500">
                Task scores use six weighted signals; handover scores use seven mutually exclusive signals without double-counting.
              </p>
              <div className="space-y-3">
                <div className="text-xs font-semibold text-surface-600 uppercase tracking-wide">
                  Task Factors
                </div>
                {TASK_RISK_WEIGHT_DOCS.map((w) => (
                  <div key={w.factor} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-surface-700">{w.factor}</span>
                      <span className="text-surface-400 tabular-nums">max {w.weight}pts</span>
                    </div>
                    <p className="text-xs text-surface-400 leading-snug">{w.description}</p>
                    <div className="h-1.5 bg-surface-100 rounded-full overflow-hidden">
                      <div
                        className="h-1.5 bg-brand-400 rounded-full"
                        style={{ width: `${w.weight}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-3 pt-2 border-t border-surface-100">
                <div className="text-xs font-semibold text-surface-600 uppercase tracking-wide">
                  Handover Factors
                </div>
                {HANDOVER_RISK_WEIGHT_DOCS.map((w) => (
                  <div key={w.factor} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-surface-700">{w.factor}</span>
                      <span className="text-surface-400 tabular-nums">max {w.weight}pts</span>
                    </div>
                    <p className="text-xs text-surface-400 leading-snug">{w.description}</p>
                    <div className="h-1.5 bg-surface-100 rounded-full overflow-hidden">
                      <div
                        className="h-1.5 bg-brand-400 rounded-full"
                        style={{ width: `${w.weight}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-start gap-2 bg-surface-50 rounded-lg p-3 mt-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-surface-500">
                  Handover scores aggregate each distinct risk signal across active tasks without double-counting or averaging out critical items.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
