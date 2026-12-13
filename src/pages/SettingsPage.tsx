import { useState } from 'react';
import { CheckCircle2, Database, RotateCcw, ShieldAlert, UserCheck, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Avatar } from '../components/ui/Avatar';
import { useActivity, useHandovers, useTasks, useWorkspace } from '../context/hooks';

export function SettingsPage() {
  const { currentUser, loadStatus, resetDemoData } = useWorkspace();
  const { tasks } = useTasks();
  const { handovers } = useHandovers();
  const { activity } = useActivity();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Workspace Settings"
        subtitle="Local demonstration controls, storage status, and scoring reference"
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Local Demo Session */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-brand-600" />
              <h2 className="section-title">Active Local Operator</h2>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-surface-50 border border-surface-200">
              <Avatar user={currentUser} size="md" showOnline />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-surface-900">{currentUser.name}</div>
                <div className="text-xs text-surface-500">
                  {currentUser.role} · {currentUser.team}
                </div>
                <div className="text-xs text-surface-400 mt-0.5">{currentUser.email}</div>
              </div>
            </div>
            <p className="text-xs text-surface-500 leading-relaxed">
              This demo runs locally as <strong>{currentUser.name}</strong>. Handovers assigned to other
              technicians enforce receiver-only acknowledgement and rejection rules and cannot be signed off by another user.
            </p>
          </div>

          {/* Browser Persistence & Reset */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-brand-600" />
              <h2 className="section-title">Local Storage & Demo Data</h2>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg bg-surface-50 border border-surface-200">
                <div className="text-lg font-bold text-surface-900 tabular-nums">{tasks.length}</div>
                <div className="text-xs text-surface-500">Jobs</div>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-50 border border-surface-200">
                <div className="text-lg font-bold text-surface-900 tabular-nums">{handovers.length}</div>
                <div className="text-xs text-surface-500">Handovers</div>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-50 border border-surface-200">
                <div className="text-lg font-bold text-surface-900 tabular-nums">{activity.length}</div>
                <div className="text-xs text-surface-500">Events</div>
              </div>
            </div>
            <div className="text-xs text-surface-500">
              Storage status: <span className="font-medium text-surface-700 capitalize">{loadStatus}</span> (versioned localStorage).
            </div>
            <div className="pt-1 flex items-center gap-2">
              {confirmReset ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoData();
                      setConfirmReset(false);
                    }}
                    className="btn bg-red-600 text-white hover:bg-red-700 text-xs px-3 py-2"
                  >
                    Confirm Reset Workspace
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="btn-secondary text-xs px-3 py-2"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="btn-secondary text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo Workspace
                </button>
              )}
            </div>
          </div>

          {/* Risk Thresholds */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-brand-600" />
                <h2 className="section-title">Risk Scoring Thresholds</h2>
              </div>
              <Link to="/risk" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                Inspect engine →
              </Link>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded bg-green-50 text-green-800 border border-green-200">
                <span className="font-semibold">Low Risk</span>
                <span className="tabular-nums font-medium">0 – 24 pts</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-amber-50 text-amber-800 border border-amber-200">
                <span className="font-semibold">Medium Risk</span>
                <span className="tabular-nums font-medium">25 – 49 pts</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-red-50 text-red-800 border border-red-200">
                <span className="font-semibold">High Risk</span>
                <span className="tabular-nums font-medium">50 – 74 pts</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-purple-50 text-purple-800 border border-purple-200">
                <span className="font-semibold">Critical Risk</span>
                <span className="tabular-nums font-medium">75 – 100 pts</span>
              </div>
            </div>
          </div>

          {/* Honest Scope & Limitations */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-brand-600" />
              <h2 className="section-title">Implemented vs. Future Infrastructure</h2>
            </div>
            <ul className="space-y-2 text-xs text-surface-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600 flex-shrink-0 mt-0.5" />
                <span><strong>Live today:</strong> Canonical task & handover risk scoring, full task/blocker CRUD, handover draft/publish/reject/reopen/archive workflows, and versioned browser persistence.</span>
              </li>
              <li className="flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-surface-400 flex-shrink-0 mt-0.5" />
                <span><strong>Requires shared backend:</strong> Multi-user authentication, cross-device database sync, automated email/SMS notifications, and external dispatch/CMMS integrations.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
