import { useState } from 'react';
import { Plus, SlidersHorizontal, Search, SearchX, CheckSquare } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { TaskRow } from '../components/tasks/TaskRow';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { useActivity, useTasks, useWorkspace } from '../context/hooks';
import type { TaskFormInput } from '../lib/taskActions';
import type { TaskStatus, RiskLevel } from '../types';

type SortKey = 'riskScore' | 'deadline' | 'priority' | 'updatedAt';

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 };
const STATUS_OPTIONS: { value: TaskStatus | 'all'; label: string }[] = [
  { value: 'all',         label: 'All'         },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'blocked',     label: 'Blocked'     },
  { value: 'overdue',     label: 'Overdue'     },
  { value: 'not_started', label: 'Not Started' },
  { value: 'completed',   label: 'Completed'   },
];

const RISK_OPTIONS: { value: RiskLevel | 'all'; label: string }[] = [
  { value: 'all',      label: 'All Risk'      },
  { value: 'critical', label: 'Critical'      },
  { value: 'high',     label: 'High'          },
  { value: 'medium',   label: 'Medium'        },
  { value: 'low',      label: 'Low'           },
];

export function TasksPage() {
  const { tasks, createTask } = useTasks();
  const { recordActivity } = useActivity();
  const { currentUser } = useWorkspace();

  const [search, setSearch]           = useState('');
  const [statusFilter, setStatus]     = useState<TaskStatus | 'all'>('all');
  const [riskFilter, setRisk]         = useState<RiskLevel | 'all'>('all');
  const [sortKey, setSortKey]         = useState<SortKey>('riskScore');
  const [createOpen, setCreateOpen]   = useState(false);

  function handleCreateTask(input: TaskFormInput) {
    const created = createTask(input, currentUser);
    recordActivity({
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: created.blockers.length > 0 ? 'risk_raised' : 'task_created',
      actor: currentUser,
      subject: created.title,
      timestamp: new Date().toISOString(),
      meta:
        created.blockers.length > 0
          ? { flag: created.blockers[0].description }
          : undefined,
    });
    setCreateOpen(false);
  }

  const filtered = tasks
    .filter((t) => {
      const matchSearch = search === '' ||
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.description.toLowerCase().includes(search.toLowerCase()) ||
        t.tags.some((tag) => tag.toLowerCase().includes(search.toLowerCase()));
      const matchStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchRisk   = riskFilter   === 'all' || t.riskLevel === riskFilter;
      return matchSearch && matchStatus && matchRisk;
    })
    .sort((a, b) => {
      switch (sortKey) {
        case 'riskScore': return b.riskScore - a.riskScore;
        case 'deadline':
          if (!a.deadline) return  1;
          if (!b.deadline) return -1;
          return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        case 'priority': return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        case 'updatedAt': return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        default: return 0;
      }
    });

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Tasks"
        subtitle={`${tasks.length} tasks · ${tasks.filter((t) => t.riskLevel === 'high' || t.riskLevel === 'critical').length} at risk`}
        action={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
        }
      />

      <div className="flex-1 p-6 space-y-4 overflow-y-auto">
        {/* Filter bar */}
        <div className="card p-3 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-400" />
            <input
              type="text"
              placeholder="Search tasks…"
              aria-label="Search tasks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <SlidersHorizontal className="w-3.5 h-3.5 text-surface-400" />

            <select
              value={statusFilter}
              onChange={(e) => setStatus(e.target.value as TaskStatus | 'all')}
              aria-label="Filter by status"
              className="input w-auto text-xs py-1.5"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>

            <select
              value={riskFilter}
              onChange={(e) => setRisk(e.target.value as RiskLevel | 'all')}
              aria-label="Filter by risk level"
              className="input w-auto text-xs py-1.5"
            >
              {RISK_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>

            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Sort tasks"
              className="input w-auto text-xs py-1.5"
            >
              <option value="riskScore">Sort: Risk Score</option>
              <option value="deadline">Sort: Deadline</option>
              <option value="priority">Sort: Priority</option>
              <option value="updatedAt">Sort: Last Updated</option>
            </select>
          </div>
        </div>

        {/* Task count */}
        <div className="flex items-center gap-2 text-xs text-surface-400">
          <span>{filtered.length} of {tasks.length} tasks</span>
        </div>

        {/* Task list */}
        {filtered.length > 0 ? (
          <div className="space-y-3">
            {filtered.map((task) => (
              <TaskRow key={task.id} task={task} />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="card p-12 text-center space-y-3">
            <div className="w-12 h-12 bg-surface-100 rounded-xl flex items-center justify-center mx-auto">
              <CheckSquare className="w-6 h-6 text-surface-400" />
            </div>
            <p className="text-surface-700 font-medium text-sm">No tasks yet</p>
            <p className="text-surface-400 text-xs">Create your first task to start tracking handover risk.</p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="btn-primary mt-1 text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>
        ) : (
          <div className="card p-12 text-center space-y-3">
            <div className="w-12 h-12 bg-surface-100 rounded-xl flex items-center justify-center mx-auto">
              <SearchX className="w-6 h-6 text-surface-400" />
            </div>
            <p className="text-surface-700 font-medium text-sm">No tasks match your filters</p>
            <p className="text-surface-400 text-xs">Try adjusting your search or filter criteria.</p>
            <button
              onClick={() => { setSearch(''); setStatus('all'); setRisk('all'); }}
              className="btn-ghost mt-1 text-xs"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {createOpen && (
        <TaskFormModal
          mode="create"
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreateTask}
        />
      )}
    </div>
  );
}
