import { Users, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { Avatar } from '../components/ui/Avatar';
import { RiskMeter } from '../components/ui/RiskMeter';
import { useTasks, useWorkspace } from '../context/hooks';
import { scoreToRiskLevel } from '../lib/riskEngine';
import type { RiskLevel, Task } from '../types';

interface MemberStats {
  tasksOwned: number;
  tasksBlocked: number;
  tasksCompleted: number;
  avgRiskScore: number;
  riskLevel: RiskLevel;
}

function getStats(userId: string, tasks: Task[]): MemberStats {
  const owned     = tasks.filter((t) => t.owner?.id === userId);
  const blocked   = owned.filter(
    (t) =>
      t.status !== 'completed' &&
      (t.status === 'blocked' || t.blockers.some((b) => !b.resolved)),
  );
  const completed = owned.filter((t) => t.status === 'completed');
  const avg = owned.length > 0
    ? Math.round(owned.reduce((s, t) => s + t.riskScore, 0) / owned.length)
    : 0;
  const level = scoreToRiskLevel(avg);

  return {
    tasksOwned:     owned.length,
    tasksBlocked:   blocked.length,
    tasksCompleted: completed.length,
    avgRiskScore:   avg,
    riskLevel:      level,
  };
}

export function TeamPage() {
  const { tasks } = useTasks();
  const { users } = useWorkspace();
  const teams = Array.from(new Set(users.map((u) => u.team)));

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Team"
        subtitle={`${users.length} members · ${teams.length} teams`}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {teams.map((team) => {
          const members = users.filter((u) => u.team === team);
          return (
            <section key={team} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-brand-100 flex items-center justify-center">
                  <Users className="w-4 h-4 text-brand-600" />
                </div>
                <div>
                  <h2 className="section-title">{team} Team</h2>
                  <p className="section-subtitle">{members.length} member{members.length !== 1 ? 's' : ''}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {members.map((user) => {
                  const stats = getStats(user.id, tasks);
                  return (
                    <div key={user.id} className="card p-5 space-y-4 animate-fade-in">
                      {/* Header */}
                      <div className="flex items-start gap-3">
                        <Avatar user={user} size="md" showOnline />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-surface-900">{user.name}</div>
                          <div className="text-xs text-surface-500">{user.role}</div>
                          <div className={`text-xs mt-1 font-medium ${user.online ? 'text-green-600' : 'text-surface-400'}`}>
                            {user.online ? '● Online' : '○ Offline'}
                          </div>
                        </div>
                      </div>

                      {/* Stats grid */}
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="bg-surface-50 rounded-lg p-2">
                          <div className="text-lg font-bold text-surface-900 tabular-nums">{stats.tasksOwned}</div>
                          <div className="text-xs text-surface-400">Tasks</div>
                        </div>
                        <div className={`rounded-lg p-2 ${stats.tasksBlocked > 0 ? 'bg-red-50' : 'bg-surface-50'}`}>
                          <div className={`text-lg font-bold tabular-nums ${stats.tasksBlocked > 0 ? 'text-red-600' : 'text-surface-900'}`}>
                            {stats.tasksBlocked}
                          </div>
                          <div className={`text-xs ${stats.tasksBlocked > 0 ? 'text-red-500' : 'text-surface-400'}`}>Blocked</div>
                        </div>
                        <div className="bg-green-50 rounded-lg p-2">
                          <div className="text-lg font-bold text-green-700 tabular-nums">{stats.tasksCompleted}</div>
                          <div className="text-xs text-green-600">Done</div>
                        </div>
                      </div>

                      {/* Risk score */}
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-surface-500 font-medium">Avg task risk</span>
                          <span className={`font-bold tabular-nums ${
                            stats.riskLevel === 'critical' ? 'text-purple-700' :
                            stats.riskLevel === 'high'     ? 'text-red-700' :
                            stats.riskLevel === 'medium'   ? 'text-amber-700' :
                                                             'text-green-700'
                          }`}>{stats.avgRiskScore}</span>
                        </div>
                        <RiskMeter score={stats.avgRiskScore} level={stats.riskLevel} size="sm" />
                      </div>

                      {/* Status indicators */}
                      <div className="flex flex-wrap gap-2 text-xs">
                        {stats.tasksBlocked > 0 && (
                          <div className="flex items-center gap-1 text-red-600">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{stats.tasksBlocked} blocked</span>
                          </div>
                        )}
                        {stats.tasksOwned === 0 && (
                          <div className="flex items-center gap-1 text-surface-400">
                            <Clock className="w-3 h-3" />
                            <span>No active tasks</span>
                          </div>
                        )}
                        {stats.tasksCompleted > 0 && (
                          <div className="flex items-center gap-1 text-green-600">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{stats.tasksCompleted} completed</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
