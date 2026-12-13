# RELAY — Team Handover Intelligence Platform

> Make every shift change safe, visible, and accountable.

## The Problem

Teams lose context at every handover. When an on-call engineer goes offline, a sprint ends, or a team restructures, critical task context disappears. Blockers go undocumented, risk goes unmeasured, and the incoming team member starts blind.

## What RELAY Does

RELAY is a risk-aware handover platform that:

- Scores every task by handover risk (missing owner, blocker, overdue, complexity, etc.)
- Surfaces at-risk tasks before they become incidents
- Creates structured handover packages with risk summaries
- Tracks team accountability across shifts and sprints
- Provides a live risk engine with explainable factor breakdowns

## Features

- **Dashboard** — real-time risk metrics, activity feed, pending handovers
- **Task Management** — filter, sort and search tasks; risk score on every row
- **Risk Engine** — visual breakdown of risk factors per task, team-wide risk overview
- **Handovers** — create structured handover packages, select tasks, assign receiver, add notes
- **Team View** — per-member risk averages, blocked task counts, online status
- **Activity Feed** — chronological audit trail of all handover events

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8 |
| Styling | Tailwind CSS v3, Lucide React icons |
| Routing | React Router v7 |
| State | React Context API |
| Hosting | AWS Amplify Gen 3 (Phase 2) |
| Auth | Amazon Cognito (Phase 3) |
| AI | Amazon Bedrock (Phase 4) |

## Local Setup

Prerequisites: Node.js 18+ and npm 9+

```bash
git clone <repo-url>
cd RELAY
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

Other commands:

```bash
npm run build    # production build
npm run preview  # preview production build
npm run lint     # run oxlint
```

## Architecture

```
src/
├── lib/
│   └── riskEngine.ts        # canonical risk scoring (6 weighted factors)
├── context/
│   └── HandoverContext.tsx  # handover state (React Context)
├── components/
│   ├── layout/              # AppShell, Sidebar, Header
│   ├── dashboard/           # MetricCard, ActivityFeed, HandoverSummaryCard
│   ├── risk/                # RiskBreakdown, RiskFlagList
│   ├── tasks/               # TaskRow
│   └── ui/                  # Avatar, Badge, RiskMeter, MockDataBanner
├── pages/                   # one file per route
├── data/
│   └── mock.ts              # relative-date mock data layer
└── types/
    └── index.ts             # all TypeScript interfaces
```

## Risk Scoring

Every task receives a risk score (0-100) computed from six factors:

| Factor | Max Points | Trigger |
|---|---|---|
| Active blockers | 25 | Each unresolved blocker adds 15pts (capped at 25) |
| No owner | 20 | Task has no assigned owner |
| Overdue | 20 | Past deadline and not complete |
| No deadline | 15 | No due date set |
| High complexity | 10 | Multiple tags or complexity indicators |
| No description | 10 | Task has no description |

Thresholds: 0-24 = Low, 25-49 = Medium, 50-74 = High, 75-100 = Critical

The scoring logic lives in `src/lib/riskEngine.ts` and is used consistently across all views: dashboard, task details, handover pages, and the risk engine.

## Screenshots

> _Screenshots coming soon — run `npm run dev` to explore the UI._

## AWS Amplify Deployment

RELAY is designed to deploy on AWS Amplify Gen 3. The hosting configuration is managed via the Amplify console or the Amplify CLI.

To deploy to your own AWS account:

1. Install the Amplify CLI: `npm install -g @aws-amplify/cli`
2. Connect your repository to Amplify Hosting via the [AWS Amplify Console](https://console.aws.amazon.com/amplify/)
3. Amplify will detect the Vite build settings automatically (`npm run build`, output `dist/`)

The backend (auth, database, AI) will be configured in a future phase using `npx ampx` (Amplify Gen 2 CLI) with an `amplify/backend.ts` configuration file.

**Note:** No cloud resources are created by this repository. The app runs entirely on mock data until the backend is connected. The project is not yet configured for a specific AWS account.

## Hackathon Context

RELAY was built for a hackathon to demonstrate the core product concept. The current version runs on static mock data with a fully functional risk scoring engine and UI.

**Phase Roadmap:**

- **Phase 1 (complete):** Core UI — dashboard, tasks, handovers, risk engine, team view
- **Phase 2:** AWS Amplify Gen 3 hosting — shareable URL, CI/CD, PR previews
- **Phase 3:** Amplify backend — Cognito auth, managed Postgres, real handover data
- **Phase 4:** Amazon Bedrock integration — AI-generated handover summaries

## Contributing

This project is MIT licensed. See [LICENSE](./LICENSE) for details.
