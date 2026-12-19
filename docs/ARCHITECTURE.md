# Sprout Architecture

## Architectural goals

Sprout should remain a single React Native codebase for Android and iOS while keeping product logic independent from UI and platform APIs. The application is expected to work offline first, with local persistence as the source of truth during early development.

## Current stack

- **Expo SDK 58** provides the managed React Native toolchain and native configuration model.
- **React Native 0.88** renders the UI.
- **TypeScript strict mode** provides compile-time safety.
- **Expo Router** provides file-based navigation and typed routes.
- **npm** manages JavaScript dependencies.
- **Jest 30, `jest-expo`, and React Native Testing Library** provide the unit/component testing foundation.
- **expo-sqlite** provides local SQLite persistence for focus sessions, tasks, completions, and attachment metadata.
- **expo-crypto** provides UUID generation for records and evidence filenames.
- **expo-image-picker**, **expo-image-manipulator**, and **expo-file-system** provide camera/gallery selection, JPEG processing, and app-owned local photo storage.
- **Expo Go** supports development for compatible modules.
- **EAS Build / Expo development builds** are the intended path for production Android App Bundles and iOS builds.

## Application boundaries

### `src/app`

Contains Expo Router routes and layouts only. Files in this directory represent screens or route groups. Route files should stay thin and delegate product behavior to feature modules or components.

### `src/components`

Contains reusable presentational UI components. Components should receive data and callbacks through props, avoid direct persistence calls, and remain easy to render in isolation.

### `src/features`

Contains feature-oriented modules such as `today`, `timer`, `tasks`, `calendar`, and `profile`. Each feature keeps its screen body, feature-specific components, hooks, services, domain rules, and remaining mock data close together. The timer feature separates `domain` timestamp math, `services` persistence orchestration, and `hooks` React state from the screen component; the tasks feature separates task/completion domain rules, SQLite repositories, completion services, photo-evidence storage, and screen hooks the same way; the calendar feature aggregates repository-backed planned tasks, focus sessions, and completions behind a service boundary.

### `src/theme`

Contains design tokens and theme selection. Product code should consume semantic theme values rather than scattering raw colors, spacing, or radii through components.

### `src/lib`

Contains shared non-UI utilities such as date formatting and calendar grid generation, plus `src/lib/database` for SQLite initialization, versioned migrations, schema constants, the serialized database facade, and the database context/provider. This layer should not depend on feature UI.

### `src/types`

Contains shared TypeScript types and contracts used across features.

### `src/__tests__`

Contains Jest tests for cross-cutting foundation behavior such as theme configuration and shared screen/component contracts. Feature-specific tests live in feature-local `__tests__` directories, such as `src/features/calendar/__tests__`. Tests must not be placed inside `src/app` because every file there is a route or layout.

### `assets`

Contains bundled static assets such as icons, splash images, fonts, and future image assets.

### `docs`

Contains project documentation that is useful to maintainers and coding agents.

## Data and state strategy

The product is local-first. SQLite owns persistent `focus_sessions`, `tasks`, `task_completions`, and `completion_attachments` state at schema version 3; domain services own validation/status rules; React hooks own transient rendering state; screens never issue SQL.

Timer sessions are count-up records. The source of truth is timestamps: `started_at`, `paused_at`, `ended_at`, and `accumulated_pause_ms`. A React interval only refreshes the displayed value once per second and never determines elapsed time. At most one active (`running` or `paused`) session is allowed, enforced by a partial unique index and a transactional repository check. Stopping a session saves `ended_at` and `elapsed_ms` but does not complete the associated task. Per-task focused-time and session-count totals use a dedicated SQL aggregate over all matching sessions; recent-session lists shown in the UI are separately bounded.

Tasks are persistent records with `open`, `completed`, or `archived` status. Tasks may store an optional `scheduled_date` (`YYYY-MM-DD`) representing one intended local calendar day; it is not a deadline, is not derived from UTC timestamps, and is independent of session start/completion timestamps. Archived tasks are not hard-deleted, and reopening preserves prior completion history. Completion records store an immutable `task_title_snapshot`, optional note, and completion timestamp; attachment rows store metadata and app-owned `local_uri` values, never image binaries. Only the explicit Save Completion action changes a task to `completed`.

Photo evidence is selected through `expo-image-picker`, processed through `expo-image-manipulator` to JPEG at roughly 1600px max dimension and ≤8 MB, then copied into `Documents/Sprout/completion-evidence/{completionId}/` with generated filenames. Because filesystem and SQLite cannot share one transaction, the completion service stores files first, revalidates the task status inside the database transaction, writes completion + attachment rows + task status atomically, and deletes the evidence directory if the database transaction fails. Foreign keys are enabled on the managed connection with `PRAGMA foreign_keys = ON`; Expo's `withTransactionAsync` is non-exclusive, so runtime access goes through `createSerializedDatabase`, a single-connection FIFO queue whose `withTransactionAsync` runs as one indivisible queued operation and hands transaction-scoped repositories a direct executor for the same connection. This keeps unrelated reads/writes from joining another operation's transaction while preserving connection-level foreign-key enforcement; `withExclusiveTransactionAsync` is not used because it opens a separate connection that does not inherit pragmas.

After migrations finish and before the database is exposed to screens, `DatabaseProvider` runs `reconcileCompletionEvidenceForDatabase`. Reconciliation only inspects direct child directories of `Documents/Sprout/completion-evidence`, compares safe completion IDs against committed `task_completions` rows, deletes directories for uncommitted completions, removes unreferenced files inside committed directories, preserves missing attachment files and completion records, skips work while evidence writes are active or the database/filesystem is unavailable, and never deletes paths outside the evidence root. Android `ImagePicker.getPendingResultAsync()` recovery is invoked once per completion-screen mount; the native pending result is cleared on retrieval, and recovered photos are deduplicated by URI.

Today reads real focus summaries, repository-backed open/completed tasks, and the completions-today count through service boundaries. Calendar reads the same SQLite sources through `createCalendarService`: planned-task markers come from `tasks.scheduled_date`, focus-session markers from `focus_sessions.started_at`, and completion markers from `task_completions.completed_at`; these remain separate event types. Profile reads lifetime aggregates, streak day-keys, Monday-Sunday daily focus/completion summaries, and a bounded merged recent-activity feed through `createProfileService`; profile identity is local-only and not fabricated.

Remaining future surfaces include expanded profile analytics, history/session detail views, authentication, backend sync, notifications, and social/community features.

## UI, domain, and infrastructure separation

- **UI layer:** Expo Router screens and reusable components render state and forward user intent.
- **Domain layer:** Feature modules model tasks, sessions, validation, and business rules.
- **Infrastructure layer:** Persistence, media handling, notifications, and platform APIs live behind explicit adapters.

Screens should not contain persistence queries, timer arithmetic, or platform-specific side effects unless they are thin orchestration points.

## Navigation

Expo Router is the navigation system. `src/app/_layout.tsx` owns the root stack, global providers, and the database provider. `src/app/(tabs)/_layout.tsx` owns the native bottom tabs for Today, Calendar, and Profile. `src/app/(tabs)/index.tsx` and `src/app/(tabs)/calendar.tsx` refresh their data when the tab regains focus. `src/app/timer.tsx` is a dedicated pushed route outside the tab navigator and accepts optional `taskId`/`taskTitle` params for task-associated sessions. `src/app/task/new.tsx` accepts an optional `scheduledDate` param so Calendar can prefill the selected local day. Route files remain thin wrappers around feature screen modules.

## Native configuration

Native projects are generated through Continuous Native Generation. `app.json` owns the permanent application identifiers, app name, icons, splash configuration, supported platforms, and config plugins. Do not hand-edit generated `android/` or `ios/` directories.

## Current limitations

- No authentication or cloud synchronization.
- No backend or API client.
- Focus sessions, tasks, completions, attachment metadata, task scheduled dates, calendar activity, and profile statistics are persisted locally; expanded profile analytics and broader history views are not implemented.
- Photo evidence is stored only on-device; there is no upload, backup, or cloud sync.
- Startup evidence reconciliation cannot recover a completion whose SQLite commit succeeded after its evidence files were already deleted; it preserves records and only removes provably orphaned/unreferenced files.
- Android picker recovery depends on `getPendingResultAsync()` and process/activity restoration behavior; it has not been verified on a physical device with Don't keep activities or process death.
- Profile identity is local-only; streak/weekly activity use SQLite `date(..., 'localtime')`, so changing the device timezone can change historical local-day attribution.
- Calendar month markers cover the padded Monday-first grid range; selected-day lists are bounded previews with an explicit Show all activity action, while summary counts use unbounded aggregate queries.
- Timer sessions and completions are attributed to the local day they started/completed; multi-day pause/session proration and recurrence are not implemented.
- No Android foreground service or wake lock; elapsed time is timestamp-based and assumes the app can recalculate on foreground/restart.
- UI has not yet been verified on physical Android/iOS devices, emulators, or simulators.
