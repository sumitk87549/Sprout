# Sprout Product UX

## Product summary

Sprout is a personal productivity and accountability app. The near-term workflow is: create or select a task, run a focus session, complete the task with a note and optional photographic proof, then review the saved session in history, profile, and calendar surfaces.

Phase 1 implements the mobile UI foundation only. All product data is mocked so the visual system, navigation, and screen layouts can be validated before persistence or timer logic is introduced.

## Navigation map

```text
Root Stack
├── (tabs) — Native bottom tabs
│   ├── index       → Today
│   ├── calendar    → Calendar
│   └── profile     → Profile
└── timer           → Focus Timer preview, outside the tab bar
```

- `src/app/_layout.tsx` owns the root stack, theme provider, status bar, and timer screen options.
- `src/app/(tabs)/_layout.tsx` owns the three native tab triggers.
- `src/app/(tabs)/index.tsx`, `calendar.tsx`, and `profile.tsx` are thin route wrappers.
- `src/app/timer.tsx` presents the timer preview as a pushed screen with a back affordance.

## Screen responsibilities

### Today

Route: `/` inside the Today tab.

The landing dashboard introduces Sprout, shows a contextual greeting and current date, summarizes the day, and presents the next focus session. It includes:

- Sprout branding and tagline.
- Time-aware greeting and long-form date.
- Daily focused-time, completed-task, and focus-session stats.
- A focus-session card with a prominent **Preview Timer** action.
- Today's mock task list with status indicators.
- A designed empty state for days without tasks.

Primary action: open the static timer preview at `/timer`.

### Focus Timer preview

Route: `/timer`.

A dedicated non-tab screen that previews the future timer experience:

- Large circular timer visualization with an example `25:00` value.
- Selected task display.
- Focus-session label.
- Start, pause, resume, and stop controls.
- Back navigation through the native stack header.

This screen is intentionally static. Controls are disabled and the UI states that the timer engine is not implemented yet.

### Calendar

Route: `/calendar` inside the Calendar tab.

A productivity-history surface that currently uses deterministic mock activity:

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
2. User reviews the daily summary and upcoming focus session.
3. User taps **Preview Timer** to inspect the future timer layout.
4. User returns to Today and browses mock tasks.
5. User switches to **Calendar** to explore monthly activity and select days.
6. User switches to **Profile** to review lifetime stats, weekly activity, and recent sessions.

## Mock data boundaries

Mock data is isolated from screen components:

- `src/features/today/mock-data.ts` — daily summary, focus preview, and task list.
- `src/features/timer/mock-data.ts` — static timer preview copy and example values.
- `src/features/calendar/mock-data.ts` — deterministic per-day activity generator.
- `src/features/profile/mock-data.ts` — profile identity, stats, weekly chart points, and recent activity.

Screens consume these modules directly. There is no state-management package, database, API client, or persistence layer yet. When real data arrives, repositories/services should replace these mock modules behind the same UI boundaries.

## Planned future interactions

- Task creation, editing, completion, notes, and photo proof.
- Real timer state transitions: idle, running, paused, stopped, completed.
- Accurate session duration tracking and interruption recovery.
- Local persistence for tasks, sessions, notes, proof references, and history.
- Calendar filters and richer session detail views.
- Profile editing once authentication exists.
- Future shared communities, goals, and accountability features.

Until those phases are implemented, interactive-looking controls must remain disabled or perform only local UI preview/navigation actions.
