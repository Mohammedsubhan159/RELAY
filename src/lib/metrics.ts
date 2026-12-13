import type { DashboardMetric, Handover, Task } from '../types';

/**
 * Derives all Dashboard KPI metrics directly from live task and handover arrays.
 * Ensures metric cards always agree with the Task, Handover, and Risk Engine views.
 */
export function computeDashboardMetrics(
  tasks: Task[],
  handovers: Handover[],
  now: Date = new Date(),
): DashboardMetric[] {
  const activeTasks = tasks.filter((t) => t.status !== 'completed');
  const overdueTasks = activeTasks.filter(
    (t) =>
      t.status === 'overdue' ||
      (!!t.deadline && new Date(t.deadline) < now),
  );
  const atRiskTasks = activeTasks.filter(
    (t) => t.riskLevel === 'high' || t.riskLevel === 'critical',
  );
  const openBlockers = activeTasks.reduce((sum, t) => {
    const unresolved = t.blockers.filter((b) => !b.resolved).length;
    return sum + (unresolved === 0 && t.status === 'blocked' ? 1 : unresolved);
  }, 0);
  const pendingHandovers = handovers.filter(
    (h) => h.status === 'pending_review' || h.status === 'draft',
  );
  const avgRiskScore =
    tasks.length > 0
      ? Math.round(tasks.reduce((sum, t) => sum + t.riskScore, 0) / tasks.length)
      : 0;
  const ownedTasks = tasks.filter((t) => !!t.owner).length;
  const coveragePct =
    tasks.length > 0 ? Math.round((ownedTasks / tasks.length) * 100) : 0;

  return [
    {
      id: 'm1',
      label: 'Active Jobs',
      value: activeTasks.length,
      deltaLabel: `${tasks.length} total jobs`,
      trend: 'neutral',
      format: 'number',
      icon: 'CheckSquare',
      color: 'brand',
    },
    {
      id: 'm2',
      label: 'High-Risk Work',
      value: atRiskTasks.length,
      deltaLabel: `${overdueTasks.length} overdue`,
      trend: atRiskTasks.length > 0 ? 'up' : 'neutral',
      format: 'number',
      icon: 'AlertTriangle',
      color: 'red',
    },
    {
      id: 'm3',
      label: 'Open Blockers',
      value: openBlockers,
      deltaLabel: 'Across active jobs',
      trend: openBlockers > 0 ? 'up' : 'neutral',
      format: 'number',
      icon: 'ShieldAlert',
      color: 'amber',
    },
    {
      id: 'm4',
      label: 'Pending Handovers',
      value: pendingHandovers.length,
      deltaLabel: `${handovers.length} total handovers`,
      trend: 'neutral',
      format: 'number',
      icon: 'ArrowRightLeft',
      color: 'brand',
    },
    {
      id: 'm5',
      label: 'Avg Risk Score',
      value: avgRiskScore,
      deltaLabel: `Mean across ${tasks.length} jobs`,
      trend: avgRiskScore >= 50 ? 'up' : 'down',
      format: 'number',
      icon: 'TrendingDown',
      color: avgRiskScore >= 50 ? 'red' : 'green',
    },
    {
      id: 'm6',
      label: 'Owner Coverage',
      value: `${coveragePct}%`,
      deltaLabel: `${ownedTasks} of ${tasks.length} jobs assigned`,
      trend: coveragePct === 100 ? 'up' : 'neutral',
      format: 'percent',
      icon: 'Users',
      color: 'brand',
    },
  ];
}
