import { Plus, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { MetricCard } from '../components/dashboard/MetricCard';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import { HandoverSummaryCard } from '../components/dashboard/HandoverSummaryCard';
import { TaskRow } from '../components/tasks/TaskRow';
import { MOCK_METRICS, MOCK_ACTIVITY, MOCK_TASKS } from '../data/mock';
import { useHandovers } from '../context/HandoverContext';

const TODAY = new Date().toLocaleDateString('en-GB', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});

export function DashboardPage() {
  const { handovers } = useHandovers();

  const atRiskTasks = MOCK_TASKS
    .filter((t) => t.riskLevel === 'high' || t.riskLevel === 'critical')
    .slice(0, 3);

  const pendingHandovers = handovers.filter(
    (h) => h.status === 'pending_review' || h.status === 'draft',
  );

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Dashboard"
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
            {MOCK_METRICS.map((m) => (
              <MetricCard key={m.id} metric={m} />
            ))}
          </div>
        </section>

        {/* Main grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Left: at-risk tasks */}
          <div className="xl:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="section-title">At-Risk Tasks</h2>
              <Link
                to="/tasks"
                className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="space-y-3">
              {atRiskTasks.map((task) => (
                <TaskRow key={task.id} task={task} />
              ))}
            </div>
          </div>

          {/* Right: pending handovers + activity */}
          <div className="space-y-4">
            {pendingHandovers.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="section-title">Pending Handovers</h2>
                  <Link
                    to="/handovers"
                    className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
                  >
                    View all <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="space-y-3">
                  {pendingHandovers.map((h) => (
                    <HandoverSummaryCard key={h.id} handover={h} />
                  ))}
                </div>
              </div>
            )}

            <ActivityFeed events={MOCK_ACTIVITY} />
          </div>
        </div>
      </div>
    </div>
  );
}
