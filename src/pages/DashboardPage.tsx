import {
  Plus,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  Users,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { MetricCard } from '../components/dashboard/MetricCard';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import { HandoverSummaryCard } from '../components/dashboard/HandoverSummaryCard';
import { TaskRow } from '../components/tasks/TaskRow';
import { Avatar } from '../components/ui/Avatar';
import { RiskMeter } from '../components/ui/RiskMeter';
import { useActivity, useHandovers, useTasks, useWorkspace } from '../context/hooks';
import { computeDashboardMetrics } from '../lib/metrics';
import { scoreToRiskLevel } from '../lib/riskEngine';

const TODAY = new Date().toLocaleDateString('en-GB', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});

interface CriticalActionItem {
  id: string;
  label: string;
  detail: string;
  to: string;
  severity: 'high' | 'medium';
}

export function DashboardPage() {
  const { tasks } = useTasks();
  const { handovers } = useHandovers();
  const { activity } = useActivity();
  const { users } = useWorkspace();

  const metrics = computeDashboardMetrics(tasks, handovers);

  const highRiskAndOverdue = tasks
    .filter(
      (t) =>
        t.status !== 'completed' &&
        (t.riskLevel === 'high' ||
          t.riskLevel === 'critical' ||
          t.status === 'overdue' ||
          t.riskFlags.some((f) => f.type === 'overdue')),
    )
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 4);

  const pendingHandovers = handovers.filter(
    (h) => h.status === 'pending_review' || h.status === 'draft',
  );

  // Build live prioritized action queue directly from tasks and handovers
  const criticalActions: CriticalActionItem[] = [];
  for (const t of tasks) {
    if (t.status === 'completed') continue;
    const isOverdue =
      t.status === 'overdue' || t.riskFlags.some((f) => f.type === 'overdue');
    const openBlockers = t.blockers.filter((b) => !b.resolved).length;
    if (isOverdue) {
      criticalActions.push({
        id: `ca-overdue-${t.id}`,
        label: t.title,
        detail: `Overdue · Risk ${t.riskScore}`,
        to: `/tasks/${t.id}`,
        severity: 'high',
      });
    } else if (!t.owner) {
      criticalActions.push({
        id: `ca-owner-${t.id}`,
        label: t.title,
        detail: 'Unassigned — needs an accountable technician',
        to: `/tasks/${t.id}`,
        severity: 'high',
      });
    } else if (openBlockers > 0 || t.status === 'blocked') {
      criticalActions.push({
        id: `ca-blocker-${t.id}`,
        label: t.title,
        detail: `${Math.max(1, openBlockers)} unresolved blocker${openBlockers > 1 ? 's' : ''}`,
        to: `/tasks/${t.id}`,
        severity: 'medium',
      });
    }
  }
  for (const h of handovers) {
    if (h.status === 'pending_review' && !h.acknowledged) {
      criticalActions.push({
        id: `ca-ho-${h.id}`,
        label: h.title,
        detail: `Awaiting acknowledgement from ${h.toUser.name}`,
        to: `/handovers/${h.id}`,
        severity: h.riskScore >= 50 ? 'high' : 'medium',
      });
    }
  }

  const teamWorkload = users.map((user) => {
    const owned = tasks.filter((t) => t.owner?.id === user.id);
    const active = owned.filter((t) => t.status !== 'completed');
    const blocked = active.filter(
      (t) => t.status === 'blocked' || t.blockers.some((b) => !b.resolved),
    );
    const avg =
      owned.length > 0
        ? Math.round(owned.reduce((sum, t) => sum + t.riskScore, 0) / owned.length)
        : 0;
    return {
      user,
      activeCount: active.length,
      blockedCount: blocked.length,
      avgRisk: avg,
      riskLevel: scoreToRiskLevel(avg),
    };
  });

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Operations Dashboard"
        subtitle={TODAY}
        action={
          <Link to="/handovers/new" className="btn-primary">
            <Plus className="w-4 h-4" />
            New Handover
          </Link>
        }
      />

      <div className="flex-1 p-6 space-y-6 overflow-y-auto">

        {/* Metric cards */}
        <section>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {metrics.map((m) => (
              <MetricCard key={m.id} metric={m} />
            ))}
          </div>
        </section>

        {/* Main grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Left 2 columns: Critical actions, High-Risk & Overdue work, Team Workload */}
          <div className="xl:col-span-2 space-y-6">

            {/* Critical Actions Requiring Attention */}
            <section className="card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="section-title flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Actions Requiring Attention
                </h2>
                <span className="text-xs text-surface-400">
                  {criticalActions.length > 5
                    ? `Top 5 of ${criticalActions.length}`
                    : `${criticalActions.length} item${criticalActions.length !== 1 ? 's' : ''}`}
                </span>
              </div>

              {criticalActions.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>All active jobs and handovers have clear ownership and no blockers.</span>
                </div>
              ) : (
                <ul className="divide-y divide-surface-100">
                  {criticalActions.slice(0, 5).map((item) => (
                    <li key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                            item.severity === 'high' ? 'bg-red-500' : 'bg-amber-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-surface-800 truncate">{item.label}</div>
                          <div className="text-xs text-surface-500">{item.detail}</div>
                        </div>
                      </div>
                      <Link
                        to={item.to}
                        className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1 flex-shrink-0"
                      >
                        Inspect <ArrowRight className="w-3 h-3" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* High-Risk & Overdue Work */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="section-title">High-Risk & Overdue Jobs</h2>
                <Link
                  to="/tasks"
                  className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
                >
                  View all jobs <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              {highRiskAndOverdue.length > 0 ? (
                <div className="space-y-3">
                  {highRiskAndOverdue.map((task) => (
                    <TaskRow key={task.id} task={task} />
                  ))}
                </div>
              ) : (
                <div className="card p-8 text-center space-y-2">
                  <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-5 h-5 text-green-600" />
                  </div>
                  <p className="text-sm font-medium text-surface-800">No high-risk or overdue jobs</p>
                  <p className="text-xs text-surface-400">
                    All active jobs currently score below the high-risk threshold (50+).
                  </p>
                </div>
              )}
            </section>

            {/* Team Workload */}
            <section className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="section-title flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand-600" />
                  Team Workload & Risk
                </h2>
                <Link
                  to="/team"
                  className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
                >
                  Team view <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {teamWorkload.map(({ user, activeCount, blockedCount, avgRisk, riskLevel }) => (
                  <div
                    key={user.id}
                    className="p-3 rounded-lg border border-surface-200 bg-surface-50/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar user={user} size="xs" showOnline />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-surface-800 truncate">{user.name}</div>
                          <div className="text-[11px] text-surface-400 truncate">{user.role}</div>
                        </div>
                      </div>
                      <div className="text-right text-[11px] text-surface-500 flex-shrink-0">
                        <span className="font-semibold text-surface-800">{activeCount}</span> active
                        {blockedCount > 0 && (
                          <span className="text-red-600 font-medium"> · {blockedCount} blocked</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <RiskMeter score={avgRisk} level={riskLevel} size="sm" />
                      </div>
                      <span className="text-[11px] font-semibold text-surface-600 tabular-nums w-12 text-right">
                        Risk {avgRisk}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right column: pending handovers + activity */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="section-title flex items-center gap-2">
                  <Clock className="w-4 h-4 text-brand-600" />
                  Pending Handovers
                </h2>
                <Link
                  to="/handovers"
                  className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              {pendingHandovers.length > 0 ? (
                <div className="space-y-3">
                  {pendingHandovers.map((h) => (
                    <HandoverSummaryCard key={h.id} handover={h} />
                  ))}
                </div>
              ) : (
                <div className="card p-6 text-center space-y-1.5">
                  <p className="text-sm font-medium text-surface-700">No pending handovers</p>
                  <p className="text-xs text-surface-400">
                    All shift handovers are approved or archived.
                  </p>
                </div>
              )}
            </div>

            <ActivityFeed events={activity.slice(0, 8)} />
          </div>
        </div>
      </div>
    </div>
  );
}
