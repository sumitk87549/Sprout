# Sprout Product UX

## Product summary

Sprout is a personal productivity and accountability app. The near-term workflow is: create or select a task, optionally schedule it for a local calendar day, run a count-up focus session, optionally complete the task with a note and up to three photographic proofs, save the completion locally, and review tasks/sessions on Today and Calendar while profile surfaces remain mocked.

Phase 1 established the mobile UI foundation. Phase 2 made the focus timer real and added local SQLite persistence for focus sessions. Phase 3 added persistent tasks, explicit completion records, notes, and local photo evidence. Phase 3.0.1 added the My Tasks management surface for active, completed, and archived tasks. Phase 4A replaced mock calendar data with real scheduled-task, focus-session, and completion activity and made Today’s completions count reflect `task_completions` records; profile statistics remain mocked until Phase 4B.

## Navigation map

```text
Root Stack
├── DatabaseProvider
├── (tabs) — Native bottom tabs
│   ├── index       → Today
│   ├── calendar    → Calendar
│   └── profile     → Profile
├── timer           → Focus Timer, outside the tab bar
├── tasks           → My Tasks (active, completed, archived)
└── task/           → New, details, edit, and complete task routes
```

- `src/app/_layout.tsx` owns the root stack, theme provider, safe-area provider, database provider, status bar, and timer screen options.
- `src/app/(tabs)/_layout.tsx` owns the three native tab triggers.
- `src/app/(tabs)/index.tsx` refreshes Today focus data when the tab regains focus.
- `src/app/timer.tsx` accepts optional `taskId` and `taskTitle` params and presents the timer as a pushed screen with a back affordance.
- `src/app/tasks.tsx` is the thin My Tasks route for status-filtered task management.
- `src/app/task/{new,details,edit,complete}.tsx` are thin routes for task creation, details, editing, and completion; they accept an `id` param where needed, and `task/new` accepts an optional `scheduledDate` prefill from Calendar.

## Screen responsibilities

### Today

Route: `/` inside the Today tab.

The landing dashboard introduces Sprout, shows a contextual greeting and current date, summarizes the day, and presents the next focus session. It includes:

- Sprout branding and tagline.
- Time-aware greeting and long-form date.
- Real focused-time and focus-session stats for the current local day.
- Real completions-today count from local `task_completions` records.
- A focus-session card that starts focus for the first open task or prompts task creation when none exist.
- Recent saved focus sessions for the day.
- An **Active tasks** list backed by SQLite with per-task **Focus** actions and row navigation to details.
- A **Completed** section showing recent completed tasks; both sections have designed empty states.
- A **My tasks** link that opens the full task-management screen without crowding the dashboard.

Primary actions: create a task, open task details, start focus for an open task, review completed tasks, or open My Tasks for archived/completed management.

### Focus Timer

Route: `/timer?taskId=<id>&taskTitle=<title>`.

A dedicated non-tab screen backed by the focus-session service:

- Large circular elapsed-time visualization in `HH:MM:SS`.
- Selected task title from route params, or the recovered active session's snapshot title.
- Session state: idle/ready, running, paused, or saved.
- Start, pause, resume, and stop controls matched to the current state.
- Stop requires confirmation so accidental touches do not discard a running timer.
- A saved-session confirmation after stop.
- Understandable error text for database or transition failures.

The timer is count-up: it starts at `00:00:00` and measures focused time. It is not a Pomodoro countdown. Stopping saves a focus session but does not mark the task complete, and multiple sessions may belong to the same task. The timer also blocks new sessions for completed/archived tasks until they are reopened.

### Task Details

Route: `/task/details?id=<taskId>`.

A repository-backed detail view for one task:

- Title, description, status badge, created/updated timestamps.
- Total focused time and complete focus-session count across all sessions, with recent history kept bounded for display.
- Recent focus-session history and previous completion records with notes and photo thumbnails.
- Actions matched to status: Start Focus Session, Edit, Complete, Reopen, and Archive.
- Completed/archived tasks explain that they must be reopened before new focus sessions or completion.

### Task Completion

Route: `/task/complete?id=<taskId>`.

The explicit completion workflow:

- Shows the task title and current status.
- Optional completion note with a clear character limit.
- Optional photo proof from camera or gallery, up to three images, with previews and remove actions.
- Processes images locally to JPEG and stores them under app-owned documents storage; photos never leave the device.
- Save Completion is the only action that marks the task completed; Cancel leaves the task unchanged.
- If a focus session is still active, the UI warns that saving will not stop the timer and asks for confirmation.

### My Tasks

Route: `/tasks`.

A dedicated task-management screen backed by the task and focus-session services:

- **Active**, **Completed**, and **Archived** filters query real SQLite records.
- Each row shows the task title, description when present, status, original creation date, accumulated focused time, and complete focus-session count across all sessions.
- Row press opens task details for completion/focus history.
- Archived rows provide **Restore**; completed rows provide **Reopen**. Both use the existing reopen transition, preserving the task ID and all historical records.
- Empty, loading, and error states are handled per filter.

### Calendar

Route: `/calendar` inside the Calendar tab.

A SQLite-backed productivity-history surface:

- Month header with previous/next controls and month/year title.
- Monday-first month grid padded to full weeks, based on the device's current local date.
- Today highlight, selected-day highlight, and dimmed adjacent-month cells.
- Distinct markers for planned tasks (`tasks.scheduled_date`), focus sessions (`focus_sessions.started_at`), and task completions (`task_completions.completed_at`), with a legend.
- Selected-day summary stats for planned tasks, focused time, focus sessions, and completions.
- Three separate selected-day sections: planned tasks (including completed/archived with status labels), focus sessions with title snapshots and duration/status, and completion cards with notes and local photo thumbnails or missing-image placeholders.
- Bounded day lists with an explicit **Show all activity** action when more records exist.
- Empty, loading, and error states for month and selected-day data.

Month navigation and day selection work locally. Month changes keep the selected day-of-month when possible so the details panel stays aligned with the visible month. Tapping **Add task** on a selected day opens task creation with that local `YYYY-MM-DD` prefilled.

### Profile

Route: `/profile` inside the Profile tab.

A local profile and productivity surface backed by SQLite:

- Local-profile identity with Sprout branding; no account, handle, joined date, or editable profile fields.
- Lifetime focused time across all sessions, total completion events, and current consecutive-day streak.
- Monday-Sunday weekly chart of focused time with completion counts and today highlight.
- Recent activity feed merging focus sessions and completion events by timestamp, with notes/photo counts and navigation to task details.
- Empty, loading, and error states; refreshes when the Profile tab regains focus.

No authentication, profile editing, avatar uploads, or account functionality is implemented.

## Main user journey

1. User opens Sprout and lands on **Today**.
2. User reviews real focused-time/session stats, active tasks, completed tasks, and completions today.
3. User creates a task or opens an existing task’s details.
4. User starts focus from Today, a task row, or task details; completed/archived tasks must be reopened first.
5. User opens **My Tasks** to filter active, completed, or archived work, inspect history through details, restore an archived task, or reopen a completed task.
6. User starts, pauses, resumes, or stops the count-up session; stopping asks for confirmation and saves the session locally without completing the task.
7. User completes the task through the completion workflow, optionally adding a note and up to three photos.
8. User returns to Today and sees updated task/completion state after the tab regains focus.
9. User switches to **Calendar** to review real planned tasks, focus sessions, and completions for any local day, or to **Profile** for still-mocked progress surfaces.

## Timer states and persistence

- **Idle:** no active or stopped session is selected; Start is available when a task title exists.
- **Running:** elapsed time is `now - started_at - accumulated_pause_ms`; the UI refreshes once per second but the clock/timestamps are the source of truth.
- **Paused:** elapsed time freezes at `paused_at - started_at - accumulated_pause_ms`; Resume adds the pause span to `accumulated_pause_ms`.
- **Stopped:** `ended_at` and final `elapsed_ms` are persisted; the session remains readable but is no longer active.

At most one running or paused session may exist. Recovery reloads the active session from SQLite on launch/foreground, restores paused state when needed, and does not create duplicates. Sessions are attributed to the local day they started for Today summaries.

## Mock data boundaries

Mock data is isolated from screen components; Sprout no longer ships feature mock data for Today, Calendar, or Profile.

Focus sessions, tasks, completions, attachment metadata, scheduled dates, calendar activity, and profile statistics are written to and read from SQLite through feature services and `src/lib/database`; photo binaries stay in app-owned file storage.

## Planned future interactions

- Profile analytics expansion such as monthly views, filters, and session/task breakdowns.
- History and session detail views.
- Task recurrence or time-of-day scheduling if explicitly approved.
- Profile editing once authentication exists.
- Future shared communities, goals, and accountability features.
- Optional cloud backup/sync only after an explicit backend phase is approved.

Controls outside the implemented timer flow should remain disabled or perform only local UI/navigation actions until their phase is approved.
