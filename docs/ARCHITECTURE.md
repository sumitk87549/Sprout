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

Contains feature-oriented modules such as `today`, `timer`, `tasks`, `calendar`, and `profile`. Each feature keeps its screen body, feature-specific components, hooks, services, domain rules, and mock data close together. The timer feature separates `domain` timestamp math, `services` persistence orchestration, and `hooks` React state from the screen component; the tasks feature separates task/completion domain rules, SQLite repositories, completion services, photo-evidence storage, and screen hooks the same way.

### `src/theme`

Contains design tokens and theme selection. Product code should consume semantic theme values rather than scattering raw colors, spacing, or radii through components.

### `src/lib`

Contains shared non-UI utilities such as date formatting and calendar grid generation, plus `src/lib/database` for SQLite initialization, versioned migrations, schema constants, and the database context/provider. This layer should not depend on feature UI.

### `src/types`

Contains shared TypeScript types and contracts used across features.

### `src/__tests__`

Contains Jest tests for cross-cutting foundation behavior such as theme configuration and shared screen/component contracts. Feature-specific tests live in feature-local `__tests__` directories, such as `src/features/calendar/__tests__`. Tests must not be placed inside `src/app` because every file there is a route or layout.

### `assets`

Contains bundled static assets such as icons, splash images, fonts, and future image assets.

### `docs`

Contains project documentation that is useful to maintainers and coding agents.

## Data and state strategy

The product is local-first. SQLite owns persistent `focus_sessions`, `tasks`, `task_completions`, and `completion_attachments` state; domain services own validation/status rules; React hooks own transient rendering state; screens never issue SQL.

Timer sessions are count-up records. The source of truth is timestamps: `started_at`, `paused_at`, `ended_at`, and `accumulated_pause_ms`. A React interval only refreshes the displayed value once per second and never determines elapsed time. At most one active (`running` or `paused`) session is allowed, enforced by a partial unique index and a transactional repository check. Stopping a session saves `ended_at` and `elapsed_ms` but does not complete the associated task. Per-task focused-time and session-count totals use a dedicated SQL aggregate over all matching sessions; recent-session lists shown in the UI are separately bounded.

Tasks are persistent records with `open`, `completed`, or `archived` status. Archived tasks are not hard-deleted, and reopening preserves prior completion history. Completion records store an immutable `task_title_snapshot`, optional note, and completion timestamp; attachment rows store metadata and app-owned `local_uri` values, never image binaries. Only the explicit Save Completion action changes a task to `completed`.

Photo evidence is selected through `expo-image-picker`, processed through `expo-image-manipulator` to JPEG at roughly 1600px max dimension and ≤8 MB, then copied into `Documents/Sprout/completion-evidence/{completionId}/` with generated filenames. Because filesystem and SQLite cannot share one transaction, the completion service stores files first and deletes the evidence directory if the database transaction fails. Foreign keys are enabled on the main connection with `PRAGMA foreign_keys = ON`; completion writes use `withTransactionAsync` on that connection because `withExclusiveTransactionAsync` uses a separate connection that does not inherit connection-level pragmas.

Today reads real focus summaries, repository-backed open/completed tasks, and the completions-today count through service boundaries. Calendar activity and profile statistics remain mock-data surfaces until their phases.

Remaining future surfaces include calendar/profile projections over persisted sessions and completions, history/session detail views, authentication, backend sync, notifications, and social/community features.

## UI, domain, and infrastructure separation

- **UI layer:** Expo Router screens and reusable components render state and forward user intent.
- **Domain layer:** Feature modules model tasks, sessions, validation, and business rules.
- **Infrastructure layer:** Persistence, media handling, notifications, and platform APIs live behind explicit adapters.

Screens should not contain persistence queries, timer arithmetic, or platform-specific side effects unless they are thin orchestration points.

## Navigation

Expo Router is the navigation system. `src/app/_layout.tsx` owns the root stack, global providers, and the database provider. `src/app/(tabs)/_layout.tsx` owns the native bottom tabs for Today, Calendar, and Profile. `src/app/(tabs)/index.tsx` refreshes Today focus data when the tab regains focus. `src/app/timer.tsx` is a dedicated pushed route outside the tab navigator and accepts optional `taskId`/`taskTitle` params for task-associated sessions. Route files remain thin wrappers around feature screen modules.

## Native configuration

Native projects are generated through Continuous Native Generation. `app.json` owns the permanent application identifiers, app name, icons, splash configuration, supported platforms, and config plugins. Do not hand-edit generated `android/` or `ios/` directories.

## Current limitations

- No authentication or cloud synchronization.
- No backend or API client.
- Focus sessions, tasks, completions, and attachment metadata are persisted locally; calendar/profile history projections and broader history views are not implemented.
- Photo evidence is stored only on-device; there is no upload, backup, or cloud sync.
- Calendar activity and profile stats remain mock data.
- Timer sessions are attributed to the local day they started; multi-day pause/session proration is not implemented.
- No Android foreground service or wake lock; elapsed time is timestamp-based and assumes the app can recalculate on foreground/restart.
- UI has not yet been verified on physical Android/iOS devices, emulators, or simulators.
