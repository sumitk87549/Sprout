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
- **Expo Go** supports development for compatible modules.
- **EAS Build / Expo development builds** are the intended path for production Android App Bundles and iOS builds.

## Application boundaries

### `src/app`

Contains Expo Router routes and layouts only. Files in this directory represent screens or route groups. Route files should stay thin and delegate product behavior to feature modules or components.

### `src/components`

Contains reusable presentational UI components. Components should receive data and callbacks through props, avoid direct persistence calls, and remain easy to render in isolation.

### `src/features`

Contains feature-oriented modules such as `today`, `timer`, `calendar`, and `profile`. Each feature keeps its screen body, feature-specific components, and mock data close together. Feature modules should own domain logic and state as real product capabilities are added.

### `src/theme`

Contains design tokens and theme selection. Product code should consume semantic theme values rather than scattering raw colors, spacing, or radii through components.

### `src/lib`

Contains shared non-UI utilities such as date formatting and calendar grid generation. This layer should not depend on feature UI or persistence concerns.

### `src/types`

Contains shared TypeScript types and contracts used across features.

### `src/__tests__`

Contains Jest tests for cross-cutting foundation behavior such as theme configuration and shared screen/component contracts. Feature-specific tests live in feature-local `__tests__` directories, such as `src/features/calendar/__tests__`. Tests must not be placed inside `src/app` because every file there is a route or layout.

### `assets`

Contains bundled static assets such as icons, splash images, fonts, and future image assets.

### `docs`

Contains project documentation that is useful to maintainers and coding agents.

## Data and state strategy

The product is intended to be local-first. There is no backend and no persistence layer yet. Phase 1 screens consume isolated mock-data modules; future phases will introduce local persistence, with SQLite as the planned database. Feature modules should access persistence through a small repository or service boundary rather than querying storage directly from screens.

Expected domain entities include:

- Tasks
- Focus sessions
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

Expo Router is the navigation system. `src/app/_layout.tsx` owns the root stack and global providers. `src/app/(tabs)/_layout.tsx` owns the native bottom tabs for Today, Calendar, and Profile. `src/app/timer.tsx` is a dedicated pushed route outside the tab navigator for the timer preview. Route files remain thin wrappers around feature screen modules.

## Native configuration

Native projects are generated through Continuous Native Generation. `app.json` owns the permanent application identifiers, app name, icons, splash configuration, supported platforms, and config plugins. Do not hand-edit generated `android/` or `ios/` directories.

## Current limitations

- No authentication or cloud synchronization.
- No backend or API client.
- No SQLite database yet.
- No task, timer, note, proof, history, profile, or calendar persistence.
- Phase 1 product surfaces use mock data only; the timer preview controls are intentionally disabled.
- UI has not yet been verified on physical Android/iOS devices, emulators, or simulators.
