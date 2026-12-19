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

## Phase 3.0.1 — Archived task management

**Status:** Implemented; validated with TypeScript, ESLint, Jest/RNTL, Expo Doctor, and `git diff --check`. Device testing was not performed.

Scope:

- Add a **My Tasks** screen with Active, Completed, and Archived filters backed by SQLite task and focus-session services.
- Show archived task title, description, status, original creation date, accumulated focused time, and focus-session count.
- Restore archived tasks and reopen completed tasks through the existing task service so IDs, focus sessions, completion records, notes, and photo attachments are preserved.
- Link My Tasks from Today and keep task details as the place to inspect completion/focus history.
- Add screen and navigation tests for archived/completed retrieval, restore/reopen, details navigation, and remount persistence.

Explicitly out of scope for this phase: calendar scheduling or historical activity integration, authentication, backend sync, notifications, social/community features, and destructive task deletion.

## Phase 3.1 — Persistence integrity and crash-recovery hardening

**Status:** Implemented; validated with TypeScript, ESLint, Jest/RNTL including real SQLite integrity tests, Expo Doctor, and Expo exports. Physical Android crash/process-death testing was not performed.

Scope:

- Serialize runtime SQLite access through a single managed connection so Expo's non-exclusive `withTransactionAsync` cannot be joined by unrelated operations.
- Keep `PRAGMA foreign_keys = ON` on the managed connection and route completion insert + attachment metadata + task-status update through one indivisible transaction with in-transaction status revalidation.
- Add real SQLite tests for foreign-key enforcement, invalid references, rollback, archival history preservation, queue recovery after errors, and concurrent completion submissions.
- Add idempotent startup reconciliation for orphaned `completion-evidence/{completionId}` directories and unreferenced files while preserving committed evidence and completion records.
- Audit Android `getPendingResultAsync()` recovery for once-only retrieval, remount behavior, cancellation, and URI deduplication.

Explicitly out of scope for this phase: calendar scheduling or historical activity integration, authentication, backend sync, notifications, social/community features, destructive task deletion, and physical-device crash testing.

## Phase 4A — Real calendar, task scheduling, and daily activity

**Status:** Implemented; validated with TypeScript, ESLint, Jest/RNTL including real SQLite migration/calendar tests, Expo Doctor, and Expo exports. Physical Android/iOS picker and calendar interaction testing was not performed.

Scope:

- Increment SQLite schema to version 3 with nullable `tasks.scheduled_date` (`YYYY-MM-DD`), an index, and non-destructive migration preserving existing tasks, sessions, completions, and attachments.
- Add local date-key parsing/formatting, local day/month ranges, and Monday-first padded month-grid helpers without UTC date slicing for date-only values.
- Add optional Schedule Date to task create/edit forms using `@react-native-community/datetimepicker` `9.2.1`, with clear/preserve semantics and Calendar-day prefill via `/task/new?scheduledDate=YYYY-MM-DD`.
- Replace mock Calendar data with `createCalendarService` aggregations over planned tasks, focus-session start timestamps, and completion timestamps for the visible month grid.
- Show selected-day planned tasks, focus sessions, and completion records with notes/photo thumbnails, separate summary metrics, bounded lists with Show all activity, and navigation to task details.
- Make Today’s completions metric count real `task_completions` rows for the current local day and label it **Completions today**.

Explicitly out of scope for this phase: recurring tasks, deadlines/time-of-day scheduling, notifications, profile analytics, authentication, backend sync, social/community features, destructive task deletion, and new bottom tabs.

## Phase 4B — Real profile, productivity statistics, and activity history

**Status:** Implemented; validated with TypeScript, ESLint, Jest/RNTL including real SQLite profile tests, Expo Doctor, and Expo exports. Physical device testing was not performed.

Scope:

- Replace fabricated profile identity with a local-profile presentation and remove mock name/handle/joined date.
- Add `createProfileService` for lifetime focused time, completion-event count, current streak, Monday-Sunday weekly focus/completion summary, and bounded recent activity merged from focus sessions and completions.
- Add repository aggregates/day-key queries for positive-duration focus days, lifetime focus stats, daily focus stats, all-completion count, completion day keys, daily completion counts, and recent completions.
- Rebuild the weekly chart and recent activity feed on real SQLite data with focus-refresh on the Profile tab.

Explicitly out of scope: authentication, cloud identity/profile editing, avatars/uploads, backend sync, social features, notifications, new tabs, and new chart libraries.

## Phase 4C — Profile analytics

Planned scope:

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

Phases 0, 0.1, 1, 2, 3, 3.0.1, 3.1, 4A, and 4B are implemented. Focus sessions, tasks, scheduled dates, completions, local photo evidence, serialized SQLite transactions, startup evidence reconciliation, calendar activity, profile lifetime stats/streak/weekly chart/recent activity are real on-device behavior; remaining profile analytics are intentionally deferred. The app has a coherent mobile UI for Today, Calendar, Profile, task management/completion, archived-task restore/reopen, a persistent count-up focus timer, and a real SQLite-backed calendar with optional task scheduling. Focus sessions, tasks, scheduled dates, completions, local photo evidence, serialized SQLite transactions, startup evidence reconciliation, and calendar activity are real on-device behavior; profile statistics remain intentionally mocked until Phase 4B.
