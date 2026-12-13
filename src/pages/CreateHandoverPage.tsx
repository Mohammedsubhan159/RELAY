import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { RiskBadge } from '../components/ui/Badge';
import { useHandovers } from '../context/HandoverContext';
import { MOCK_TASKS, MOCK_USERS } from '../data/mock';
import type { Handover, RiskLevel } from '../types';

// MOCK_USERS[0] is the current user (Sarah Chen / u1)
const CURRENT_USER = MOCK_USERS[0];
const RECEIVER_OPTIONS = MOCK_USERS.filter((u) => u.id !== CURRENT_USER.id);

export function CreateHandoverPage() {
  const navigate = useNavigate();
  const { addHandover } = useHandovers();

  const [title, setTitle] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  function toggleTask(id: string) {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!title.trim()) {
      setError('Please enter a handover title.');
      return;
    }
    if (!receiverId) {
      setError('Please select a receiver.');
      return;
    }
    setError('');

    const receiver = MOCK_USERS.find((u) => u.id === receiverId)!;
    const selectedTasks = MOCK_TASKS.filter((t) => selectedTaskIds.includes(t.id));
    const scores = selectedTasks.map((t) => t.riskScore);
    const avgScore = scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0;
    const level: RiskLevel =
      avgScore >= 75 ? 'critical'
      : avgScore >= 50 ? 'high'
      : avgScore >= 25 ? 'medium'
      : 'low';
    const allFlags = selectedTasks.flatMap((t) => t.riskFlags);

    const newHandover: Handover = {
      id: `h-${Date.now()}`,
      title: title.trim(),
      status: 'draft',
      fromUser: CURRENT_USER,
      toUser: receiver,
      team: receiver.team,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      scheduledFor: new Date().toISOString(),
      tasks: selectedTasks,
      summary: 'Draft handover created manually.',
      nextSteps: [],
      riskScore: avgScore,
      riskLevel: level,
      riskFlags: allFlags,
      notes: notes.trim(),
      acknowledged: false,
    };

    addHandover(newHandover);
    navigate('/handovers');
  }

  return (
    <div className="flex flex-col h-full">
      <Header title="New Handover" subtitle="Create a handover for your team" />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto space-y-6">

          <form onSubmit={handleSubmit} noValidate>
            <div className="card p-6 space-y-5">

              {/* Error message */}
              {error && (
                <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}

              {/* Title */}
              <div className="space-y-1.5">
                <label
                  htmlFor="handover-title"
                  className="block text-sm font-medium text-surface-700"
                >
                  Handover Title <span className="text-red-500">*</span>
                </label>
                <input
                  id="handover-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Platform Team — End of Sprint 15"
                  className="input"
                  required
                />
              </div>

              {/* Receiver */}
              <div className="space-y-1.5">
                <label
                  htmlFor="handover-receiver"
                  className="block text-sm font-medium text-surface-700"
                >
                  Receiver <span className="text-red-500">*</span>
                </label>
                <select
                  id="handover-receiver"
                  value={receiverId}
                  onChange={(e) => setReceiverId(e.target.value)}
                  className="input"
                  required
                >
                  <option value="">Select a team member…</option>
                  {RECEIVER_OPTIONS.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.role}
                    </option>
                  ))}
                </select>
              </div>

              {/* Task selection */}
              <div className="space-y-2">
                <span className="block text-sm font-medium text-surface-700">
                  Tasks{' '}
                  <span className="text-surface-400 font-normal">
                    ({selectedTaskIds.length} selected)
                  </span>
                </span>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {MOCK_TASKS.map((task) => {
                    const checked = selectedTaskIds.includes(task.id);
                    return (
                      <label
                        key={task.id}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors duration-150 ${
                          checked
                            ? 'bg-brand-50 border-brand-300'
                            : 'bg-white border-surface-200 hover:border-surface-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTask(task.id)}
                          className="w-4 h-4 rounded border-surface-300 text-brand-600 accent-brand-600 flex-shrink-0"
                        />
                        <span className="flex-1 text-sm text-surface-800 leading-snug">
                          {task.title}
                        </span>
                        <RiskBadge level={task.riskLevel} score={task.riskScore} size="sm" />
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label
                  htmlFor="handover-notes"
                  className="block text-sm font-medium text-surface-700"
                >
                  Handover Notes
                </label>
                <textarea
                  id="handover-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                  placeholder="Add any context, priorities or watch-outs for the receiver…"
                  className="input resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-surface-100">
                <button
                  type="button"
                  onClick={() => navigate('/handovers')}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Handover
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
