import { FlaskConical } from 'lucide-react';

/**
 * Visible reminder that all data is static mock data.
 * Remove when Amplify backend is wired in Phase 3.
 */
export function MockDataBanner() {
  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-medium">
      <FlaskConical className="w-3.5 h-3.5 flex-shrink-0" />
      <span>
        <strong>Mock data</strong> — All tasks, handovers and metrics are static demo data.
        Live data will be connected when the Amplify backend is configured.
      </span>
    </div>
  );
}
