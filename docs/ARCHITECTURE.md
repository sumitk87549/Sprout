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
- **expo-sqlite** provides local SQLite persistence for focus sessions.
- **expo-crypto** provides UUID generation for session IDs.
- **Expo Go** supports development for compatible modules.
- **EAS Build / Expo development builds** are the intended path for production Android App Bundles and iOS builds.

## Application boundaries

### `src/app`

Contains Expo Router routes and layouts only. Files in this directory represent screens or route groups. Route files should stay thin and delegate product behavior to feature modules or components.

### `src/components`

Contains reusable presentational UI components. Components should receive data and callbacks through props, avoid direct persistence calls, and remain easy to render in isolation.

### `src/features`

Contains feature-oriented modules such as `today`, `timer`, `calendar`, and `profile`. Each feature keeps its screen body, feature-specific components, hooks, services, and mock data close together. The timer feature separates `domain` timestamp math, `services` persistence orchestration, and `hooks` React state from the screen component.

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

The product is local-first. Phase 2 introduced `expo-sqlite` with a `focus_sessions` table as the first persisted entity. SQLite owns persistent session state; timer domain functions own elapsed-time and transition math; React hooks own transient rendering state; screens never issue SQL.

Timer sessions are count-up records. The source of truth is timestamps: `started_at`, `paused_at`, `ended_at`, and `accumulated_pause_ms`. A React interval only refreshes the displayed value once per second and never determines elapsed time. At most one active (`running` or `paused`) session is allowed, enforced by a partial unique index and a transactional repository check. Stopping a session saves `ended_at` and `elapsed_ms` but does not complete the associated task.

Today reads real focus summaries and recent sessions for the selected local day through the focus-session service. Task completion statistics remain mocked until the task model phase. Calendar and profile remain mock-data surfaces.

Expected future domain entities include:

- Tasks
- Completion notes
- Completion media/proof references
- History entries
- Future profile and calendar projections

These entities are not implemented yet and should be introduced with their owning feature phase.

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
- Only `focus_sessions` is persisted; tasks, completion notes, proof media, and broader history are not implemented.
- Task completion statistics on Today are still mocked preview values.
- Calendar activity and profile stats remain mock data.
- Timer sessions are attributed to the local day they started; multi-day pause/session proration is not implemented.
- No Android foreground service or wake lock; elapsed time is timestamp-based and assumes the app can recalculate on foreground/restart.
- UI has not yet been verified on physical Android/iOS devices, emulators, or simulators.
