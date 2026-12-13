/**
 * Seeded local demo data — realistic field-service & building maintenance scenario.
 * All data lives in local browser storage once initialized; no external APIs or real customers.
 *
 * Dates are relative to Date.now() so the demo stays realistic over time.
 * Risk scores are always derived by computeTaskRiskScore and computeHandoverRiskScore.
 */

import type {
  User,
  Task,
  Handover,
  ActivityEvent,
  NextStep,
  PersistedTask,
  PersistedHandover,
} from '../types';
import { computeHandoverRiskScore, computeTaskRiskScore } from '../lib/riskEngine';
import { computeDashboardMetrics } from '../lib/metrics';

// ─── Date helpers ─────────────────────────────────────────────────────────────

function daysFromNow(n: number): string {
  return new Date(Date.now() + n * 86400000).toISOString();
}
function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString();
}
function hoursAgo(n: number): string {
  return new Date(Date.now() - n * 3600000).toISOString();
}

// ─── Demo Team Members ────────────────────────────────────────────────────────

export const MOCK_USERS: User[] = [
  {
    id: 'u1',
    name: 'Sarah Chen',
    email: 'sarah.chen@relay-demo.local',
    role: 'Field Operations Lead',
    team: 'HVAC & Controls',
    online: true,
    avatar: 'SC',
  },
  {
    id: 'u2',
    name: 'Marcus Webb',
    email: 'marcus.webb@relay-demo.local',
    role: 'Senior HVAC Technician',
    team: 'HVAC & Controls',
    online: false,
    avatar: 'MW',
  },
  {
    id: 'u3',
    name: 'Priya Nair',
    email: 'priya.nair@relay-demo.local',
    role: 'Dispatch Coordinator',
    team: 'Dispatch & QA',
    online: true,
    avatar: 'PN',
  },
  {
    id: 'u4',
    name: 'Jordan Okafor',
    email: 'jordan.okafor@relay-demo.local',
    role: 'Master Electrician',
    team: 'Electrical',
    online: true,
    avatar: 'JO',
  },
  {
    id: 'u5',
    name: 'Lena Fischer',
    email: 'lena.fischer@relay-demo.local',
    role: 'Compliance & Testing Tech',
    team: 'Electrical',
    online: false,
    avatar: 'LF',
  },
  {
    id: 'u6',
    name: 'Dev Kumar',
    email: 'dev.kumar@relay-demo.local',
    role: 'Plant & Refrigeration Tech',
    team: 'Plant & Safety',
    online: true,
    avatar: 'DK',
  },
];

// ─── Maintenance Jobs (Tasks) ─────────────────────────────────────────────────

export function createInitialTasks(): PersistedTask[] {
  return [
    {
      id: 't1',
      title: 'Chiller Unit #2 isolation valve replacement — Northgate Complex',
      description:
        'Isolate chilled-water loop, braze new 42mm solenoid valve, pressure-test with nitrogen to 28 bar, and log refrigerant charge before restart.',
      status: 'in_progress',
      priority: 'urgent',
      owner: MOCK_USERS[0],
      assignees: [MOCK_USERS[0], MOCK_USERS[3]],
      deadline: daysFromNow(3),
      createdAt: daysAgo(15),
      updatedAt: daysAgo(1),
      tags: ['hvac', 'refrigeration', 'complex'],
      blockers: [
        {
          id: 'b1',
          description: 'OEM isolation valve shipment held at depot — awaiting supplier courier ETA.',
          raisedBy: MOCK_USERS[3],
          raisedAt: daysAgo(3),
          resolved: false,
        },
      ],
    },
    {
      id: 't2',
      title: 'Roof exhaust fan belt & damper inspection — Civic Plant Room',
      description:
        'Inspect twin belt drives on EF-04, verify actuator end-switches, and check airflow differential pressure against commissioning baseline.',
      status: 'not_started',
      priority: 'medium',
      owner: undefined,
      assignees: [],
      deadline: undefined,
      createdAt: daysAgo(6),
      updatedAt: daysAgo(6),
      tags: ['hvac', 'preventive'],
      blockers: [],
    },
    {
      id: 't3',
      title: 'Main switchgear thermal imaging & load test — Harbour Depot',
      description:
        'Capture infrared thermography across MDB-1 busbars under peak load and verify earth-fault relay trip curves.',
      status: 'blocked',
      priority: 'high',
      owner: MOCK_USERS[4],
      assignees: [MOCK_USERS[4]],
      deadline: daysFromNow(5),
      createdAt: daysAgo(11),
      updatedAt: daysAgo(1),
      tags: ['electrical', 'compliance'],
      blockers: [
        {
          id: 'b2',
          description: 'Site manager has not confirmed the 2-hour isolation window yet.',
          raisedBy: MOCK_USERS[4],
          raisedAt: daysAgo(1),
          resolved: false,
        },
      ],
    },
    {
      id: 't4',
      title: 'Boiler pressure sensor calibration — Riverside Clinic',
      description:
        'Calibrate differential pressure transmitters on Boiler #1 & #2 and confirm BMS alarm thresholds.',
      status: 'in_progress',
      priority: 'medium',
      owner: MOCK_USERS[5],
      assignees: [MOCK_USERS[5]],
      deadline: daysFromNow(10),
      createdAt: daysAgo(8),
      updatedAt: daysAgo(1),
      tags: ['hvac', 'controls'],
      blockers: [],
    },
    {
      id: 't5',
      title: 'Emergency generator ATS transfer relay overhaul',
      description:
        'Replace worn contactors on Automatic Transfer Switch #2 and complete 15-minute on-load failover verification.',
      status: 'in_progress',
      priority: 'urgent',
      owner: MOCK_USERS[1],
      assignees: [MOCK_USERS[1], MOCK_USERS[0]],
      deadline: daysFromNow(7),
      createdAt: daysAgo(7),
      updatedAt: daysAgo(0),
      tags: ['electrical', 'core'],
      blockers: [],
    },
    {
      id: 't6',
      title: 'Quarterly fire-damper sign-off log — Westside Offices',
      description: 'Completed drop-testing of 24 motorized fire dampers and filed compliance certificate.',
      status: 'completed',
      priority: 'high',
      owner: MOCK_USERS[2],
      assignees: [MOCK_USERS[2]],
      deadline: daysAgo(3),
      createdAt: daysAgo(15),
      updatedAt: daysAgo(1),
      tags: ['compliance'],
      blockers: [],
    },
    {
      id: 't7',
      title: 'Sub-panel breaker labelling & arc-flash audit — Unit 4B',
      description: 'Verify circuit directory labels against live circuits and update arc-flash warning decals.',
      status: 'not_started',
      priority: 'high',
      owner: MOCK_USERS[3],
      assignees: [MOCK_USERS[3]],
      deadline: daysFromNow(16),
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
      tags: ['electrical', 'safety'],
      blockers: [],
    },
    {
      id: 't8',
      title: 'A/C condenser coil chemical clean & leak check — East Wing',
      description: '',
      status: 'overdue',
      priority: 'urgent',
      owner: MOCK_USERS[1],
      assignees: [MOCK_USERS[1]],
      deadline: daysAgo(2),
      createdAt: daysAgo(12),
      updatedAt: daysAgo(3),
      tags: ['hvac', 'refrigeration', 'complex'],
      blockers: [
        {
          id: 'b3',
          description: 'Roof permit-to-work expired — waiting on building security renewal.',
          raisedBy: MOCK_USERS[1],
          raisedAt: daysAgo(2),
          resolved: false,
        },
        {
          id: 'b4',
          description: 'Condenser isolation breaker locked out by night shift without key log.',
          raisedBy: MOCK_USERS[0],
          raisedAt: daysAgo(1),
          resolved: false,
        },
      ],
    },
  ];
}

const BASE_TASKS: PersistedTask[] = createInitialTasks();

export const MOCK_TASKS: Task[] = BASE_TASKS.map((t) => {
  const { score, level, flags } = computeTaskRiskScore(t);
  return { ...t, riskScore: score, riskLevel: level, riskFlags: flags };
});

// ─── Next Steps ───────────────────────────────────────────────────────────────

function createInitialNextSteps(): NextStep[] {
  return [
    {
      id: 'ns1',
      description: 'Confirm OEM isolation valve courier tracking before 09:00 dispatch',
      assignee: MOCK_USERS[0],
      dueDate: daysFromNow(2),
      completed: false,
    },
    {
      id: 'ns2',
      description: 'Assign HVAC technician to Civic Plant Room exhaust fan inspection',
      assignee: MOCK_USERS[2],
      dueDate: daysFromNow(3),
      completed: false,
    },
    {
      id: 'ns3',
      description: 'Call Harbour Depot site manager to lock in 2-hour isolation window',
      assignee: MOCK_USERS[4],
      dueDate: daysFromNow(2),
      completed: false,
    },
    {
      id: 'ns4',
      description: 'Verify ATS transfer contactor torque specs before on-load test',
      assignee: MOCK_USERS[1],
      dueDate: daysFromNow(4),
      completed: false,
    },
  ];
}

// ─── Handovers ────────────────────────────────────────────────────────────────

export function createInitialHandovers(): PersistedHandover[] {
  return [
    {
      id: 'h1',
      title: 'HVAC & Controls — Day-to-Night Shift Handover',
      status: 'pending_review',
      fromUser: MOCK_USERS[0],
      toUser: MOCK_USERS[1],
      team: 'HVAC & Controls',
      createdAt: daysAgo(1),
      updatedAt: hoursAgo(6),
      scheduledFor: daysFromNow(1),
      taskIds: ['t1', 't2', 't3', 't5'],
      summary:
        'Chiller #2 at Northgate remains isolated awaiting the OEM solenoid valve. Civic Plant Room exhaust inspection still needs a named technician. Harbour Depot thermal scan is blocked pending a shutdown window.',
      nextSteps: createInitialNextSteps(),
      notes:
        'Marcus — do not re-energise Chiller #2 until the new solenoid valve is brazed and pressure-tested. Call Priya if the Harbour Depot shutdown window opens before 18:00.',
      acknowledged: false,
      statusHistory: [
        {
          id: 'hh1',
          action: 'created',
          actor: MOCK_USERS[0],
          timestamp: daysAgo(1),
        },
        {
          id: 'hh2',
          action: 'published',
          actor: MOCK_USERS[0],
          timestamp: hoursAgo(6),
        },
      ],
    },
    {
      id: 'h2',
      title: 'Electrical & Plant — Weekend On-Call Handover',
      status: 'approved',
      fromUser: MOCK_USERS[5],
      toUser: MOCK_USERS[3],
      team: 'Electrical',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(2),
      scheduledFor: daysAgo(2),
      taskIds: ['t4', 't7'],
      summary:
        'Riverside Clinic boiler sensor calibration 60% complete; Unit 4B breaker labelling scheduled for Monday morning. No active safety blockers.',
      nextSteps: [
        {
          id: 'ns5',
          description: 'Complete Boiler #2 differential pressure trim and sign BMS checklist',
          assignee: MOCK_USERS[3],
          dueDate: daysFromNow(5),
          completed: false,
        },
      ],
      notes: '',
      acknowledged: true,
      acknowledgedAt: daysAgo(2),
      statusHistory: [
        {
          id: 'hh3',
          action: 'created',
          actor: MOCK_USERS[5],
          timestamp: daysAgo(3),
        },
        {
          id: 'hh4',
          action: 'published',
          actor: MOCK_USERS[5],
          timestamp: daysAgo(3),
        },
        {
          id: 'hh5',
          action: 'acknowledged',
          actor: MOCK_USERS[3],
          timestamp: daysAgo(2),
        },
      ],
    },
    {
      id: 'h3',
      title: 'Compliance Sign-off — Westside Fire Dampers',
      status: 'archived',
      fromUser: MOCK_USERS[2],
      toUser: MOCK_USERS[0],
      team: 'Dispatch & QA',
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
      scheduledFor: daysAgo(2),
      taskIds: ['t6'],
      summary: 'All 24 fire dampers tested, passed, and compliance certificate filed.',
      nextSteps: [],
      notes: '',
      acknowledged: true,
      acknowledgedAt: daysAgo(2),
      statusHistory: [
        {
          id: 'hh6',
          action: 'created',
          actor: MOCK_USERS[2],
          timestamp: daysAgo(2),
        },
        {
          id: 'hh7',
          action: 'acknowledged',
          actor: MOCK_USERS[0],
          timestamp: daysAgo(2),
        },
        {
          id: 'hh8',
          action: 'archived',
          actor: MOCK_USERS[2],
          timestamp: daysAgo(2),
        },
      ],
    },
  ];
}

const taskLookup = new Map(MOCK_TASKS.map((t) => [t.id, t]));

export const MOCK_HANDOVERS: Handover[] = createInitialHandovers().map((h) => {
  const tasks = h.taskIds
    .map((id) => taskLookup.get(id))
    .filter((t): t is Task => Boolean(t));
  const hydratedBase = { ...h, tasks };
  const { score, level, flags } = computeHandoverRiskScore(hydratedBase);
  return { ...hydratedBase, riskScore: score, riskLevel: level, riskFlags: flags };
});

// ─── Activity Feed ────────────────────────────────────────────────────────────

export function createInitialActivity(): ActivityEvent[] {
  return [
    {
      id: 'a1',
      type: 'handover_published',
      actor: MOCK_USERS[0],
      subject: 'HVAC & Controls — Day-to-Night Shift Handover',
      timestamp: hoursAgo(2),
      meta: { handoverId: 'h1' },
    },
    {
      id: 'a2',
      type: 'risk_raised',
      actor: MOCK_USERS[3],
      subject: 'Chiller Unit #2 isolation valve replacement — Northgate Complex',
      timestamp: hoursAgo(3),
      meta: { flag: 'OEM isolation valve shipment held at depot' },
    },
    {
      id: 'a3',
      type: 'task_blocked',
      actor: MOCK_USERS[4],
      subject: 'Main switchgear thermal imaging & load test — Harbour Depot',
      timestamp: hoursAgo(23),
    },
    {
      id: 'a4',
      type: 'handover_approved',
      actor: MOCK_USERS[3],
      subject: 'Electrical & Plant — Weekend On-Call Handover',
      timestamp: daysAgo(1),
      meta: { handoverId: 'h2' },
    },
    {
      id: 'a5',
      type: 'task_completed',
      actor: MOCK_USERS[2],
      subject: 'Quarterly fire-damper sign-off log — Westside Offices',
      timestamp: daysAgo(1),
    },
    {
      id: 'a6',
      type: 'owner_assigned',
      actor: MOCK_USERS[2],
      subject: 'Sub-panel breaker labelling & arc-flash audit — Unit 4B',
      timestamp: daysAgo(2),
    },
    {
      id: 'a7',
      type: 'task_created',
      actor: MOCK_USERS[1],
      subject: 'Emergency generator ATS transfer relay overhaul',
      timestamp: daysAgo(3),
    },
  ];
}

export const MOCK_ACTIVITY: ActivityEvent[] = createInitialActivity();

// ─── Dashboard Metrics ────────────────────────────────────────────────────────

export const MOCK_METRICS = computeDashboardMetrics(MOCK_TASKS, MOCK_HANDOVERS);
