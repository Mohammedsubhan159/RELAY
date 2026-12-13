# RELAY — Team Handover & Operational Risk Platform

> Make every shift handover safe, visible, and accountable.

## Overview

Teams lose critical operational context during shift changes. When field technicians finish a shift, jobs remain blocked, ownership goes unassigned, deadlines slip, and incoming staff start blind.

RELAY is a handover-risk and accountability web application designed for small-business operations teams (demonstrated with a building maintenance & HVAC/electrical service scenario). It scores active jobs and shift handovers using an explainable, deterministic risk engine and enforces structured draft, review, acknowledgement, rejection, and archive workflows.

## Key Features

* **Operations Dashboard** (`/`) — Live KPI cards (active jobs, high-risk/overdue work, open blockers, pending handovers, average risk score, owner coverage), prioritized actions requiring attention, team workload breakdown, pending handovers, and chronological activity feed.
* **Job / Task Lifecycle** (`/tasks`, `/tasks/:id`) — Create, edit, filter, search, and sort jobs; assign or clear owners; manage deadlines; transition statuses; and add, edit, resolve/reopen, or remove blockers with immediate risk recalculation.
* **Shift Handover Lifecycle** (`/handovers`, `/handovers/new`, `/handovers/:id`) — Create and edit drafts, link canonical jobs by ID, add/toggle/remove next steps, publish for review, enforce receiver-only acknowledgement or rejection with a mandatory reason, reopen rejected handovers, archive completed handovers, and inspect full status history.
* **Explainable Risk Engine** (`/risk`) — Deterministic 0–100 scoring for both jobs (6 weighted factors) and handovers (7 mutually exclusive factors with zero double-counting or averaging-out of critical work), factor breakdowns, risk flags, and rule-based recommended actions.
* **Team Workload View** (`/team`) — Per-technician active jobs, blocked counts, completed counts, online indicator, and average task risk.
* **Local Persistence & Demo Controls** (`/settings`) — Versioned `localStorage` persistence with legacy migration, corrupt-state recovery, and guarded demo workspace reset.

## Canonical Risk Scoring

Thresholds: **0–24 Low**, **25–49 Medium**, **50–74 High**, **75–100 Critical** (`src/lib/riskEngine.ts`).

### Task Risk (6 Weighted Factors, max 100 pts)
Completed jobs carry **0** active handover risk.

| Factor | Max Points | Trigger |
|---|---:|---|
| Active blockers | 25 | 15 pts for 1 unresolved blocker, 25 pts for 2+ (or 15 pts if status is `blocked`) |
| No owner | 20 | No accountable owner assigned |
| Overdue | 20 | Past deadline (or status `overdue`) and not completed |
| No deadline | 15 | No due date set |
| High complexity | 10 | 3+ tags or complex domain tag (`algorithm`, `migration`, `core`, `complex`) |
| No description | 10 | Empty or whitespace-only description |

### Handover Risk (7 Mutually Exclusive Factors, max 100 pts)
Evaluated freshly from linked active tasks without double-counting or diluting critical jobs:

| Factor | Max Points | Trigger |
|---|---:|---|
| Unresolved blockers | 25 | 15 pts for 1 unresolved blocker across active tasks, 25 pts for 2+ |
| Missing ownership | 15 | 10 pts for 1 unowned active task, 15 pts for 2+ |
| Overdue deadlines | 15 | 10 pts for 1 overdue active task, 15 pts for 2+ |
| Missing deadlines | 10 | 5 pts per active task missing a deadline (max 10) |
| Complexity & context gaps | 15 | Up to 10 pts for high-complexity tasks + 5 pts if any active task lacks a description |
| Acknowledgement | 10 | 10 pts when unacknowledged and not archived |
| Next steps defined | 10 | 10 pts when no next steps are defined (unless archived) |

## Tech Stack

* **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v3, React Router v7, Lucide React
* **State & Persistence**: Decoupled React Contexts (`ActivityProvider`, `TaskProvider`, `HandoverProvider`, `WorkspaceContext`) backed by versioned `localStorage` (`src/lib/storage.ts`)
* **Testing & Linting**: Vitest, `oxlint`, `tsc -b`

## Running Locally

Prerequisites: Node.js 18+ and npm 9+.

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Verification Commands

```bash
npm test       # run Vitest unit & integration suite
npm run lint   # run oxlint
npm run build  # TypeScript type-check + Vite production build
```

## Current Demo Scope & Honest Limitations

This build is a **standalone local browser demo**:
* **Persistence**: All jobs, handovers, and activity events persist in `localStorage` inside your current browser only (`Reset demo` restores the seeded maintenance-services dataset).
* **Single Local Operator**: The active local session runs as **Sarah Chen** (`u1`). Handovers assigned to other team members strictly block acknowledgement/rejection by Sarah Chen to preserve receiver accountability rules.
* **Not Included in This Local Demo**: Multi-user authentication, cross-device database synchronization, automated email/SMS/push notifications, AI-generated summaries, and external tool integrations (these require a shared backend).

## License

MIT — see [LICENSE](./LICENSE).
