import type { RiskLevel } from '../../types';

interface RiskMeterProps {
  score: number;         // 0–100
  level: RiskLevel;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  showScore?: boolean;
}

const trackColor: Record<RiskLevel, string> = {
  low:      'bg-green-500',
  medium:   'bg-amber-500',
  high:     'bg-red-500',
  critical: 'bg-purple-600',
};

const textColor: Record<RiskLevel, string> = {
  low:      'text-green-700',
  medium:   'text-amber-700',
  high:     'text-red-700',
  critical: 'text-purple-700',
};

const heightClass = { sm: 'h-1.5', md: 'h-2', lg: 'h-3' };

export function RiskMeter({ score, level, size = 'md', showLabel = false, showScore = false }: RiskMeterProps) {
  const pct = Math.min(100, Math.max(0, score));
  return (
    <div className="w-full">
      {(showLabel || showScore) && (
        <div className="flex items-center justify-between mb-1.5">
          {showLabel && (
            <span className={`text-xs font-semibold capitalize ${textColor[level]}`}>
              {level} risk
            </span>
          )}
          {showScore && (
            <span className={`text-xs font-bold tabular-nums ${textColor[level]}`}>{score}</span>
          )}
        </div>
      )}
      <div className={`w-full bg-surface-100 rounded-full overflow-hidden ${heightClass[size]}`}>
        <div
          className={`${heightClass[size]} rounded-full transition-all duration-500 ease-out ${trackColor[level]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ─── Circular score gauge ─────────────────────────────────────────────────────

interface RiskGaugeProps {
  score: number;
  level: RiskLevel;
  size?: number;
}

const gaugeColor: Record<RiskLevel, string> = {
  low:      '#22c55e',
  medium:   '#f59e0b',
  high:     '#ef4444',
  critical: '#7c3aed',
};

export function RiskGauge({ score, level, size = 72 }: RiskGaugeProps) {
  const r = (size / 2) - 6;
  const circumference = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, score));
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div
      role="img"
      aria-label={`Risk score: ${score} out of 100, ${level} risk`}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <title>Risk score: {score} out of 100, {level} risk</title>
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="#e2e8f0" strokeWidth={6}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke={gaugeColor[level]}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-sm font-bold text-surface-900 tabular-nums">{score}</span>
    </div>
  );
}
