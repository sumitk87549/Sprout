# Sprout Roadmap

## Phase 0 — Project initialization and engineering foundation

**Status:** Implemented; foundation validated with TypeScript, lint, Expo Doctor, and development-server startup checks.

Scope:

- Initialize Expo SDK 58 with React Native, TypeScript strict mode, npm, and Expo Router.
- Configure the Android and iOS application identifiers as `com.sumitk87549.sprout`.
- Establish the `src/` directory structure.
- Add theme tokens and a minimal placeholder screen.
- Add README, architecture, roadmap, and agent instructions.
- Validate TypeScript, lint, Expo Doctor, and development-server startup.

## Phase 0.1 — Engineering readiness and testing infrastructure

**Status:** Implemented; Jest/RNTL foundation and SDK 58 documentation/agent integration verified.

Scope:

- Configure `@expo/agent-cli`, sync SDK-matching Expo documentation, and verify agent/MCP availability.
- Add Jest 30, `jest-expo`, `@types/jest`, and React Native Testing Library.
- Add `npm test`, Jest preset configuration, TypeScript Jest types, and `src/__tests__` conventions.
- Audit app identifiers, ignore rules, and dependency vulnerabilities.
- Update agent and project documentation for the testing workflow.

## Phase 1 — Mobile UI foundation

**Status:** Implemented with mocked product data; validated with TypeScript, ESLint, Jest/RNTL, and Expo Doctor.

Scope:

- Establish the Sprout visual identity with light/dark theme tokens.
- Add reusable design-system components for screens, buttons, cards, stats, sections, tasks, and empty states.
- Implement native bottom tabs for Today, Calendar, and Profile.
- Implement the Today dashboard with daily summary, focus-session card, and mock tasks.
- Implement a dedicated Focus Timer screen outside the tab navigator.
- Implement the Calendar screen with month navigation, day selection, activity indicators, and mock session details.
- Implement the Profile screen with identity placeholders, lifetime stats, weekly activity, and recent activity.
- Keep product data in isolated mock-data modules.
- Document the navigation map, screen responsibilities, and future UX direction in `docs/PRODUCT_UX.md`.

Explicitly out of scope for this phase: timer logic, task persistence, completion workflow, photo proof, authentication, backend services, SQLite, and social/community features.

## Phase 2 — Reliable timer engine and local session persistence

**Status:** Implemented; validated with TypeScript, ESLint, Jest/RNTL, Expo Doctor, and Expo exports. Device/background-kill testing was not performed in this environment.

Scope:

- Add `expo-sqlite` and `expo-crypto` at SDK 58-compatible versions.
- Add `src/lib/database` with SQLite initialization, versioned idempotent migrations, schema constants, and a database provider/context.
- Implement the `focus_sessions` table with timestamp fields, indexes, and a partial unique index allowing at most one running/paused session.
- Add typed focus-session repository/service boundaries so UI never issues SQL.
- Implement pure count-up domain logic for start, elapsed time, pause, resume, stop, clamping, and restoration from persisted timestamps.
- Recover the active session on app launch/foreground from SQLite without duplicating sessions.
- Convert `/timer` into a working count-up screen accepting `taskId`/`taskTitle` params, with Start/Pause/Resume/Stop controls and stop confirmation.
- Replace Today mock focused-time/session stats with real local summaries and recent sessions while keeping task-completion stats mocked.
- Add domain, repository, service, hook, recovery, and screen tests using injected clocks and database abstractions.

Explicitly out of scope for this phase: task completion, completion notes, photo proof, task CRUD, authentication, backend services, notifications, Pomodoro countdowns, and Android foreground services.

## Phase 3 — Task model and completion workflow

**Status:** Implemented; validated with TypeScript, ESLint, Jest/RNTL, Expo Doctor, and Expo exports. Camera/gallery and process-restart behavior were not verified on physical devices.

Scope:

- Add SQLite schema version 2 with `tasks`, `task_completions`, and `completion_attachments` tables, indexes, foreign keys, and non-destructive migrations.
- Implement task domain validation/status rules plus typed task, completion, and attachment repositories/services.
- Add task create/edit/details/archive/reopen flows and repository-backed Today open/completed task lists.
- Add a dedicated completion workflow with optional note, up to three processed JPEG proofs, explicit Save Completion, and active-timer warning.
- Store processed photos in app-owned `Documents/Sprout/completion-evidence/{completionId}/` storage and compensate file cleanup when database writes fail.
- Gate new focus sessions to open tasks only while preserving timestamp-based timer recovery.
- Add domain, repository, service, evidence-storage, screen, Today, and timer-gating tests.

Explicitly out of scope for this phase: authentication, backend sync, calendar/profile history integration, notifications, social/community features, and destructive task deletion.

## Phase 4 — Profile and calendar data integration

Planned scope:

- Replace profile placeholders with real account/profile data once authentication exists.
- Populate calendar activity from persisted sessions and completions.
- Add summaries and filters for sessions and tasks.
- Expand weekly/monthly productivity visualizations.

## Phase 5 — Community and accountability

Future direction only:

- Shared goals.
- Community task tracking.
- Social accountability features.
- Activity feeds.

This phase requires a backend and explicit product/security approval before implementation.

## Current implementation status

Phases 0, 0.1, 1, 2, and 3 are implemented. The app has a coherent mobile UI for Today, Calendar, Profile, task management/completion, and a persistent count-up focus timer. Focus sessions, tasks, completions, and local photo evidence are real on-device data; calendar activity and profile statistics remain intentionally mocked until later phases.
