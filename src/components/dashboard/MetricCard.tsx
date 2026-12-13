import type { ComponentType } from 'react';
import {
  CheckSquare, AlertTriangle, ShieldAlert, ArrowRightLeft,
  TrendingDown, Users, TrendingUp, Minus,
} from 'lucide-react';
import type { DashboardMetric } from '../../types';

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  CheckSquare,
  AlertTriangle,
  ShieldAlert,
  ArrowRightLeft,
  TrendingDown,
  Users,
};

const colorMap: Record<string, string> = {
  brand: 'bg-brand-50  text-brand-600',
  red:   'bg-red-50    text-red-600',
  amber: 'bg-amber-50  text-amber-600',
  green: 'bg-green-50  text-green-600',
};

interface MetricCardProps {
  metric: DashboardMetric;
}

export function MetricCard({ metric }: MetricCardProps) {
  const Icon = ICON_MAP[metric.icon] ?? CheckSquare;
  const iconClass = colorMap[metric.color] ?? colorMap.brand;

  const trendIcon =
    metric.trend === 'up'      ? <TrendingUp  className="w-3 h-3" /> :
    metric.trend === 'down'    ? <TrendingDown className="w-3 h-3" /> :
                                 <Minus        className="w-3 h-3" />;

  const trendColor =
    metric.id === 'm2' || metric.id === 'm3'
      ? metric.trend === 'down' ? 'text-green-600' : metric.trend === 'up' ? 'text-red-600' : 'text-surface-400'
      : metric.trend === 'up'   ? 'text-green-600' : metric.trend === 'down' ? 'text-red-600' : 'text-surface-400';

  return (
    <div className="card p-5 flex flex-col gap-4 animate-fade-in">
      <div className="flex items-start justify-between">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconClass}`}>
          <Icon className="w-5 h-5" />
        </div>
        {metric.delta !== undefined && metric.delta !== 0 && (
          <div className={`flex items-center gap-1 text-xs font-medium ${trendColor}`}>
            {trendIcon}
            <span>{Math.abs(metric.delta)}</span>
          </div>
        )}
      </div>

      <div>
        <div className="text-2xl font-bold text-surface-900 tabular-nums leading-none">
          {metric.value}
        </div>
        <div className="text-sm text-surface-500 mt-1">{metric.label}</div>
      </div>

      {metric.deltaLabel && (
        <div className="text-xs text-surface-400 border-t border-surface-100 pt-3">
          {metric.deltaLabel}
        </div>
      )}
    </div>
  );
}
