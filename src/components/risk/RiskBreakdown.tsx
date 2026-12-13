import type { Task } from '../../types';
import { getFactorBreakdown } from '../../lib/riskEngine';
import { RiskGauge } from '../ui/RiskMeter';
import { RiskBadge } from '../ui/Badge';

/**
 * Explains how the risk score is composed for a given task.
 * Factor weights and values come from the canonical riskEngine — the same
 * function used to populate task.riskScore, so the breakdown always matches
 * the displayed score exactly.
 */

interface RiskBreakdownProps {
  task: Task;
}

export function RiskBreakdown({ task }: RiskBreakdownProps) {
  const factors = getFactorBreakdown(task);
  const factorTotal = factors.reduce((sum, f) => sum + f.value, 0);

  return (
    <div className="card p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="section-title">Risk Breakdown</h3>
        <RiskBadge level={task.riskLevel} score={task.riskScore} />
      </div>

      <div className="flex items-center gap-6">
        <RiskGauge score={task.riskScore} level={task.riskLevel} size={80} />
        <div>
          <div className="text-3xl font-bold text-surface-900 tabular-nums">{task.riskScore}</div>
          <div className="text-sm text-surface-500">out of 100</div>
          <div className="text-xs text-surface-400 mt-1 capitalize">{task.riskLevel} risk level</div>
        </div>
      </div>

      <div className="space-y-3">
        {factors.map((f) => (
          <div key={f.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className={`font-medium ${f.value > 0 ? 'text-surface-700' : 'text-surface-400'}`}>
                {f.label}
              </span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-surface-400 truncate text-right">{f.description}</span>
                <span className={`font-bold tabular-nums flex-shrink-0 ${f.value > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {f.value > 0 ? `+${f.value}` : '0'}
                </span>
              </div>
            </div>
            <div className="h-1.5 bg-surface-100 rounded-full overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all duration-500 ${f.value > 0 ? 'bg-red-400' : 'bg-green-400'}`}
                style={{ width: `${(f.value / f.weight) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-surface-100 text-xs">
        <span className="font-semibold text-surface-700">Total</span>
        <span className="font-bold text-surface-900 tabular-nums">{factorTotal} / 100</span>
      </div>

      <p className="text-xs text-surface-400">
        Computed deterministically from 6 weighted task factors. Completed jobs carry zero active handover risk.
      </p>
    </div>
  );
}
