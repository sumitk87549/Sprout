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
- Implement a dedicated Focus Timer preview screen outside the tab navigator.
- Implement the Calendar screen with month navigation, day selection, activity indicators, and mock session details.
- Implement the Profile screen with identity placeholders, lifetime stats, weekly activity, and recent activity.
- Keep all product data in isolated mock-data modules.
- Document the navigation map, screen responsibilities, and future UX direction in `docs/PRODUCT_UX.md`.

Explicitly out of scope for this phase: timer logic, task persistence, completion workflow, photo proof, authentication, backend services, SQLite, and social/community features.

## Phase 2 — Local data foundation and task model

Planned scope:

- Introduce local-first persistence, likely SQLite through an Expo-compatible package.
- Define task, session, note, and proof data models.
- Build repositories or service boundaries for persistence.
- Replace Today/Profile/Calendar mock data with repository-backed reads where appropriate.
- Add task creation and selection UI.
- Add automated tests for domain and persistence logic.

## Phase 3 — Focus timer

Planned scope:

- Implement timer state transitions: idle, running, paused, stopped, completed.
- Persist session timing accurately across app interruptions where practical.
- Replace the disabled timer preview controls with the real timer experience.
- Add session metadata and handoff into the completion workflow.
- Add tests for timer behavior and edge cases.

## Phase 4 — Completion workflow and history

Planned scope:

- Add completion notes.
- Add optional photographic proof through an Expo-compatible media API.
- Save completed sessions to history.
- Add history and session detail views.

## Phase 5 — Profile and calendar data integration

Planned scope:

- Replace profile placeholders with real account/profile data once authentication exists.
- Populate calendar activity from persisted sessions and completions.
- Add summaries and filters for sessions and tasks.
- Expand weekly/monthly productivity visualizations.

## Phase 6 — Community and accountability

Future direction only:

- Shared goals.
- Community task tracking.
- Social accountability features.
- Activity feeds.

This phase requires a backend and explicit product/security approval before implementation.

## Current implementation status

Phases 0, 0.1, and 1 are implemented. The app has a coherent mocked mobile UI for Today, Calendar, Profile, and the timer preview, but all product functionality remains intentionally unimplemented until the data, timer, and completion phases are approved.
