# Sprout

Sprout is a cross-platform productivity application for Android and iOS. It is built around focused work sessions, documented task completion, and personal progress history.

**Focus. Complete. Grow.**

## Product direction

The intended experience is:

1. Create or select a task.
2. Start a focus timer.
3. Pause or resume the session.
4. Stop the session.
5. Add a completion note and optional photographic proof.
6. Save the completed session to local history.
7. Review sessions, tasks, and activity on profile and calendar surfaces.

Future versions may add community-based task tracking, shared goals, social accountability, and activity feeds. Those features are not part of the current foundation.

## Current status

Phase 4B adds a real local Profile with lifetime focus/completion stats, streak, weekly activity, and recent activity on top of the persistent task/completion foundation:

- Expo SDK 58 with React Native and TypeScript strict mode.
- Expo Router navigation under `src/app`.
- Native bottom tabs for Today, Calendar, and Profile.
- Persistent SQLite `tasks`, `focus_sessions`, `task_completions`, and `completion_attachments` tables with versioned migrations through schema version 3.
- Optional `tasks.scheduled_date` (`YYYY-MM-DD`) for planned local calendar days, with native date selection in task create/edit and Calendar-day prefill.
- A real SQLite-backed Calendar for planned tasks, focus sessions, and completions with month markers, selected-day details, notes, and photo thumbnails.
- A real local Profile with lifetime focused time, completion events, current streak, Monday-Sunday weekly chart, and merged recent activity; no fabricated account identity.
- Task create/edit/details/archive/reopen flows and repository-backed Today task lists.
- A dedicated completion workflow with an optional note and up to three camera/gallery photos stored in app-owned documents storage.
- A working count-up focus timer backed by local `focus_sessions` persistence; completed/archived tasks cannot start new sessions until reopened.
- Real Today focused-time/session summaries, recent sessions, open tasks, completed tasks, and a completions-today count from `task_completions`.
- Light and dark Sprout theme tokens for color, typography, spacing, radii, and shadows.
- Reusable screen, button, card, task, stat, section, and empty-state components.
- Feature modules for Today, Timer, Tasks, Calendar, and Profile.
- Jest 30, `jest-expo`, and React Native Testing Library test coverage.
- Project documentation and agent instructions.

Authentication, backend sync, expanded profile analytics, notifications, recurring tasks, and social/community features are not implemented yet. Persistence, photo evidence, scheduled dates, calendar activity, and profile statistics are local-first and on-device.

## Technology stack

- React Native `0.88.2`
- Expo SDK `~58.1.4`
- React `19.3.0`
- TypeScript `~6.0.3` with strict mode
- Expo Router `~58.1.1`
- Jest `30.5.2`, `jest-expo` `~58.0.17`, and React Native Testing Library for tests
- `expo-sqlite` `~58.0.19` for local persistence
- `expo-crypto` `~58.0.9` for UUID generation
- `expo-image-picker` `~58.0.10`, `expo-image-manipulator` `~58.0.16`, and `expo-file-system` `~58.0.18` for local photo evidence
- `@react-native-community/datetimepicker` `9.2.1` for native task schedule-date selection
- npm

## Prerequisites

- Node.js 20 or newer
- npm
- Android development: Android Studio, Android SDK, and an emulator or physical device
- iOS development: macOS with Xcode, or EAS Build for cloud builds
- Expo Go for quick compatible development builds

## Getting started

Install dependencies:

```bash
npm install
```

Start the Expo development server:

```bash
npm run start
```

Open the project:

- Press `a` in the Expo CLI to open an Android emulator or connected device.
- Scan the QR code with Expo Go on a physical device.
- Press `i` on macOS to open an iOS simulator.

Platform commands:

```bash
npm run android
npm run ios
```

If routing or native configuration changes appear stale, restart with a clean bundler cache:

```bash
npx expo start --clear
```

## Validation commands

```bash
npm run typecheck
npm run lint
npm test
npx expo-doctor
```

## Project structure

```text
.
├── app.json                 # Expo app configuration and native identifiers
├── assets/                  # App icons and splash assets
├── docs/                    # Architecture, roadmap, and product UX documentation
├── src/
│   ├── app/                 # Expo Router root stack, tabs, timer, and task routes
│   ├── components/          # Reusable UI components
│   ├── features/            # Feature screens, domain logic, services, hooks, and mock data
│   ├── lib/                 # Date/calendar utilities and the SQLite database module
│   ├── theme/               # Theme tokens and theme selection
│   ├── types/               # Shared TypeScript types
│   └── __tests__/           # Cross-cutting Jest and RNTL tests
├── AGENTS.md                # Instructions for AI coding agents
├── eslint.config.js         # ESLint flat configuration
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

Generated `ios/` and `android/` directories are intentionally ignored. Native behavior should be configured through `app.json` and Expo config plugins.

## Application identifiers

- Display name: `Sprout`
- Android package / iOS bundle identifier: `com.sumitk87549.sprout`
- URL scheme: `sprout`

These identifiers are permanent project configuration and should not be changed casually.

## License

This project is licensed under the GNU Lesser General Public License v2.1. See `LICENSE`.
