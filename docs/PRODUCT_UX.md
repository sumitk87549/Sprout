# Sprout Product UX

## Product summary

Sprout is a personal productivity and accountability app. The near-term workflow is: select a task, run a count-up focus session, stop the session, then later complete the task with a note and optional photographic proof and review the saved work in history, profile, and calendar surfaces.

Phase 1 established the mobile UI foundation. Phase 2 made the focus timer real and added local SQLite persistence for focus sessions. Today’s focused-time and session summaries are real local data; task completion, calendar activity, and profile statistics remain mocked until their phases.

## Navigation map

```text
Root Stack
├── DatabaseProvider
├── (tabs) — Native bottom tabs
│   ├── index       → Today
│   ├── calendar    → Calendar
│   └── profile     → Profile
└── timer           → Focus Timer, outside the tab bar
```

- `src/app/_layout.tsx` owns the root stack, theme provider, safe-area provider, database provider, status bar, and timer screen options.
- `src/app/(tabs)/_layout.tsx` owns the three native tab triggers.
- `src/app/(tabs)/index.tsx` refreshes Today focus data when the tab regains focus.
- `src/app/timer.tsx` accepts optional `taskId` and `taskTitle` params and presents the timer as a pushed screen with a back affordance.

## Screen responsibilities

### Today

Route: `/` inside the Today tab.

The landing dashboard introduces Sprout, shows a contextual greeting and current date, summarizes the day, and presents the next focus session. It includes:

- Sprout branding and tagline.
- Time-aware greeting and long-form date.
- Real focused-time and focus-session stats for the current local day.
- Explicitly mocked task-completion stats marked as preview data.
- A focus-session card with a prominent **Start Focus** action.
- Recent saved focus sessions for the day.
- Today's mock task list; pressing a task opens the timer with that task's ID and title.
- Designed empty states for days without sessions or tasks.

Primary actions: open `/timer` with the selected mock task, or press any task row to focus that task.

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

The timer is count-up: it starts at `00:00:00` and measures focused time. It is not a Pomodoro countdown. Stopping saves a focus session but does not mark the task complete, and multiple sessions may belong to the same task.

### Calendar

Route: `/calendar` inside the Calendar tab.

A productivity-history surface that still uses deterministic mock activity:

- Month header with previous/next controls.
- Monday-first month grid based on the device's current date.
- Today highlight and selected-day highlight.
- Activity dots for days with mock sessions.
- Selected-day summary stats and session list.
- Empty state for days without mock activity.

Month navigation and day selection work locally. Month changes keep the selected day-of-month when possible so the details panel stays aligned with the visible month.

### Profile

Route: `/profile` inside the Profile tab.

A placeholder profile and progress surface:

- Avatar placeholder, display name, handle, and joined date.
- Total focused time, completed tasks, and current streak.
- Weekly productivity bar visualization.
- Recent activity list.

No authentication, editing, or account functionality is implemented.

## Main user journey

1. User opens Sprout and lands on **Today**.
2. User reviews real focused-time/session stats and recent saved sessions.
3. User taps **Start Focus** or a task row to open the timer with that task associated.
4. User starts, pauses, resumes, or stops the count-up session; stopping asks for confirmation and saves the session locally.
5. User returns to Today and sees updated focus stats after the tab regains focus.
6. User switches to **Calendar** or **Profile** to explore still-mocked history surfaces.

## Timer states and persistence

- **Idle:** no active or stopped session is selected; Start is available when a task title exists.
- **Running:** elapsed time is `now - started_at - accumulated_pause_ms`; the UI refreshes once per second but the clock/timestamps are the source of truth.
- **Paused:** elapsed time freezes at `paused_at - started_at - accumulated_pause_ms`; Resume adds the pause span to `accumulated_pause_ms`.
- **Stopped:** `ended_at` and final `elapsed_ms` are persisted; the session remains readable but is no longer active.

At most one running or paused session may exist. Recovery reloads the active session from SQLite on launch/foreground, restores paused state when needed, and does not create duplicates. Sessions are attributed to the local day they started for Today summaries.

## Mock data boundaries

Mock data is isolated from screen components:

- `src/features/today/mock-data.ts` — mock task list and explicitly preview task-completion stats.
- `src/features/calendar/mock-data.ts` — deterministic per-day activity generator.
- `src/features/profile/mock-data.ts` — profile identity, stats, weekly chart points, and recent activity.

Focus sessions are no longer mocked: they are written to and read from SQLite through `src/features/timer/services` and `src/lib/database`. When task, completion, profile, and calendar data arrive, repositories/services should replace the remaining mock modules behind the same UI boundaries.

## Planned future interactions

- Task creation, editing, completion, notes, and photo proof.
- Real task persistence and repository-backed Today tasks.
- Completion workflow that consumes stopped focus sessions without treating stop as completion.
- History and session detail views.
- Calendar filters and richer session detail views backed by persisted data.
- Profile editing once authentication exists.
- Future shared communities, goals, and accountability features.

Controls outside the implemented timer flow should remain disabled or perform only local UI/navigation actions until their phase is approved.
