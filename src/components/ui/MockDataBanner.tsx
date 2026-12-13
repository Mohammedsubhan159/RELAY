import { useState } from 'react';
import { AlertTriangle, Database, RotateCcw, X } from 'lucide-react';
import { useWorkspace } from '../../context/hooks';

/**
 * Displays local browser persistence status, any storage recovery warnings,
 * and a guarded Reset Demo Workspace control.
 */
export function MockDataBanner() {
  const { storageError, dismissStorageError, resetDemoData } = useWorkspace();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 py-1.5 bg-surface-900 border-b border-surface-800 text-surface-300 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Database className="w-3.5 h-3.5 flex-shrink-0 text-brand-400" />
          <span className="truncate">
            <strong className="text-white font-medium">Local Demo Workspace</strong> — Saved in this browser only. Multi-user auth, alerts, and cloud sync require a backend.
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {confirmReset ? (
            <>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-medium transition-colors"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-0.5 rounded bg-surface-800 hover:bg-surface-700 text-surface-200 transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Reset demo
            </button>
          )}
        </div>
      </div>

      {storageError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-2 bg-red-50 border-b border-red-200 text-red-800 text-xs font-medium"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-red-600" />
            <span>{storageError}</span>
          </div>
          <button
            type="button"
            onClick={dismissStorageError}
            aria-label="Dismiss storage warning"
            className="p-0.5 rounded hover:bg-red-100 text-red-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
