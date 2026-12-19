# Sprout Agent Instructions

## Product vision

Sprout is a cross-platform Android and iOS productivity application built around focused work sessions and documented task completion. The intended user journey is:

1. Create or select a task.
2. Start a focus timer.
3. Pause or resume the timer.
4. Stop the timer.
5. Add a task-completion note and optional photographic proof.
6. Save the completed work session to history.
7. Review sessions and completion records on profile and calendar surfaces.

Future direction includes community-based task tracking, social accountability, shared goals, and activity feeds. Do not implement those features without explicit approval.

## Current MVP scope

Phases 0, 0.1, 1, 2, 3, 3.0.1, 3.1, 4A, and 4B are implemented. The app contains Expo Router navigation, native Today/Calendar/Profile tabs, persistent SQLite tasks/focus sessions/completion records/attachment metadata plus optional task `scheduled_date`, a working count-up focus timer, task CRUD/details/completion flows with optional local photo proof, serialized SQLite transaction/recovery hardening, a real SQLite-backed calendar for planned tasks/focus sessions/completions, a real local Profile with lifetime stats/streak/weekly chart/recent activity, theme tokens, reusable components, Jest/RNTL tests, and documentation.

Do not implement Phase 4C or later features unless explicitly requested. In particular, do not add authentication, backend sync, notifications, profile editing/analytics expansion, or social/community functionality.

## Technology stack and architecture

- React Native `0.88.x`
- Expo SDK `~58.x`
- React `19.x`
- TypeScript strict mode
- Expo Router `~58.x`
- Jest `30.x`, `jest-expo`, and React Native Testing Library
- npm
- Android and iOS from one codebase
- Expo Go for compatible development
- Future EAS Build / development builds for production binaries
- Local-first persistence; `expo-sqlite` stores focus sessions, tasks, completions, and attachment metadata, `expo-crypto` generates UUIDs, and Expo image/file modules keep photo evidence on-device

Architecture rules:

- Keep Expo Router routes under `src/app` thin.
- Put reusable UI in `src/components`.
- Put feature modules in `src/features` when introduced.
- Put design tokens in `src/theme`.
- Put shared utilities and infrastructure in `src/lib` when introduced.
- Put shared contracts in `src/types`.
- Separate UI, domain logic, and infrastructure.
- Access persistence through repositories or service boundaries, not directly from screens.
- Keep SQLite initialization/migrations in `src/lib/database` and task/focus-session/completion queries in feature services; UI and hooks must not issue SQL.
- Route runtime SQLite access through `createSerializedDatabase` in `src/lib/database/serialized-database.ts`; do not call `expo-sqlite` transaction APIs directly outside migrations, and keep foreign-key enforcement enabled on the managed connection.
- Run completion-evidence reconciliation only through the post-migration `onBeforeReady` path; do not perform broad filesystem cleanup or delete files outside `Documents/Sprout/completion-evidence`.
- Store `tasks.scheduled_date` as a date-only `YYYY-MM-DD` local calendar string; never derive it with UTC `toISOString().slice(0, 10)`, and keep scheduled dates, session start dates, and completion dates as separate concepts.
- Keep calendar SQL inside typed repositories/services and use local `[start, nextStart)` timestamp ranges for day/month activity; focus sessions are attributed to the local day they started.
- Generated `android/` and `ios/` directories are managed by Expo/Continuous Native Generation. Never edit them by hand.

## Expo and dependency rules

- Use the Expo SDK version installed in `package.json`; currently SDK 58.
- Before using or changing Expo, EAS, React Native, or Expo Router APIs, consult the versioned documentation for the installed SDK. SDK 58 docs are synced locally under `~/.expo/agent-cli/docs/versions/v58.0.0` and online at `https://docs.expo.dev/versions/v58.0.0/`; prefer local files and `npx @expo/agent-cli docs:search`.
- Prefer official Expo modules over third-party libraries.
- Install Expo-compatible packages with `npx @expo/agent-cli install <package>` instead of `npm install <package>` when adding dependencies.
- Do not introduce backend services such as Supabase, Firebase, Django, FastAPI, or custom servers without explicit approval.
- Do not introduce unnecessary dependencies.
- Do not add web-specific dependencies or scripts unless web support is explicitly requested.
- Do not upgrade packages unnecessarily to fix unrelated warnings.
- Do not use deprecated Expo APIs when current SDK 58 APIs are available.
- Keep `app.json` as the source of truth for app name, scheme, icons, splash configuration, supported platforms, and native identifiers.
- Never modify the Android package, iOS bundle identifier, URL scheme, or app slug without explicit approval.

## TypeScript and React standards

- TypeScript strict mode is required.
- Avoid `any`; use `unknown`, generics, unions, or explicit interfaces instead. If `any` is truly unavoidable, document why in a comment and keep it as narrow as possible.
- Use functional React components and hooks.
- Keep components focused and reusable.
- Prefer immutable updates and explicit types for domain data.
- Do not use class components.
- Do not add comments unless they explain non-obvious behavior; do not remove existing comments accidentally.
- Follow the existing code style and keep files compact.

## Naming conventions

- Files and folders: `kebab-case` for multi-word files, except React components may use `kebab-case.tsx` filenames.
- React components: `PascalCase`.
- Hooks: `useCamelCase`.
- Types and interfaces: `PascalCase`.
- Constants: `camelCase` for values, `PascalCase` only for constant objects that behave like namespaces.
- Route files follow Expo Router file-based naming.
- Boolean variables and props should read clearly, for example `isLoading` or `hasProof`.

## Repository skills

- Reusable, task-specific agent skills live in `.github/skills/<skill-name>/SKILL.md`.
- Load the skill relevant to the requested work; these skills supplement this file and do not override its scope or safety requirements.
- Skills are model-agnostic and apply to agents that support the Agent Skills format.

## Testing requirements

- The current test stack is Jest 30, `jest-expo`, `@types/jest`, and `@testing-library/react-native`.
- Before considering a task complete, run `npm run typecheck`, `npm run lint`, `npm test`, and `npx @expo/agent-cli doctor` (or `npx expo-doctor` when the agent CLI is unavailable).
- Keep tests in `src/__tests__` or feature-local `__tests__` directories; do not place tests inside `src/app` route files.
- Add meaningful automated tests for domain logic, persistence, timer behavior, task/completion rules, photo-evidence storage, foreign-key enforcement, transaction rollback/serialization, orphaned-evidence reconciliation, and picker recovery; avoid tests that only mirror static markup.
- Prefer tests that describe user-visible or domain behavior rather than implementation details.
- Verify that `npm run start` can start the Expo development server when navigation or app startup changes.
- Do not claim Android or iOS device/build testing unless it was actually performed.

## Error handling expectations

- Handle expected failures at appropriate boundaries.
- Do not silently swallow errors.
- User-facing errors should be understandable and should not expose secrets, stack traces, or internal paths.
- Infrastructure failures should be logged or surfaced through the feature's error-handling pattern.
- Avoid broad `try/catch` blocks around unrelated code.
- Validate external input before using it in domain operations.

## Git conventions

- Preserve existing repository files unless the task requires changing them.
- Do not make unrelated changes.
- Do not commit or push unless explicitly authorized.
- If committing, use concise messages focused on why the change exists.
- Never force-push, rewrite history, delete branches, or perform destructive Git operations without explicit confirmation.

## Security expectations

- Never commit secrets, credentials, tokens, private keys, or passwords.
- Never commit Android signing keystores, iOS certificates, provisioning profiles, or their passwords.
- Do not log sensitive user data.
- Do not store secrets in source control; use environment variables or secure secret stores when needed.
- Keep `.env` files and local environment files ignored.
- Follow secure defaults for media permissions, file access, and future network calls.
- Do not weaken repository security controls to make checks pass.

## Documentation expectations

- Keep `README.md`, `docs/ARCHITECTURE.md`, and `docs/ROADMAP.md` accurate when architecture or scope changes.
- Update this file when durable project conventions change.
- Explain persistence assumptions clearly; local-first persistence is the current strategy and SQLite-backed entities include focus sessions, tasks, completions, and attachment metadata.

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- Generated by `npx @expo/agent-cli agents:setup`. Everything inside the markers is overwritten on the next run. -->

## Commands

For the operations listed below, use `@expo/agent-cli` in place of the equivalent commands elsewhere in this file or in loaded skills. Use `bunx` instead of `npx` when `bun.lock` is present.

- `npx @expo/agent-cli status` — the SDK version, the native directories, whether Expo Go can run the app, and suggested next steps
- `npx @expo/agent-cli install <pkg>` — install a package at the version this SDK wants, and report what it changes natively. `install --fix` repairs incompatible versions.
- `npx @expo/agent-cli dev --ios` (or `--android` or `--web`) — get the app onto a device: it prints the plan, then runs it, and builds only when the project needs a build. Add `--plan` to print the steps without running them.
- If Metro is running when you add a platform-specific file (such as `*.web.ts`) or add, edit, or remove Metro config, run `npx @expo/agent-cli dev:stop` and repeat the original dev or start command before checking the app.
- `npx @expo/agent-cli smoke --ios` (or `--android`) — the gate before you are done: the dev server bundles, the app is up, and nothing threw. It also saves a screenshot of the app and prints its path; open it to check what the screen shows.

For everything else, run `npx @expo/agent-cli help workflow`: the other commands in order, the exit codes, and the `--json` contract. `npx @expo/agent-cli help <command>` gives the options and examples of one command.

## Expo docs

- `npx @expo/agent-cli docs:search <query>` detects the project’s SDK, downloads missing docs, and returns ranked matches with local file paths and line numbers.
- `npx @expo/agent-cli docs:sync` downloads or refreshes the docs without a search.

Both commands print the docs root and the selected SDK’s API reference directory. Skip other SDKs under `versions/`. Prefer local files over web requests. For `https://docs.expo.dev/<path>.md`, open `<path>.md` under the docs root.

## Devices

Each worktree gets its own device: `dev` and `smoke` create or reuse a simulator or emulator bound to this worktree, and `navigate` and the `runtime:*` commands use that device. Agents in parallel worktrees do not share one.
Run `npx @expo/agent-cli dev --ios` (or `--android`) before `navigate`, `runtime:reload` or `runtime:stop`, or they refuse with `NO_BOUND_DEVICE` and name the command. Never boot, shut down or delete a simulator named `agent-cli …` yourself, and never kill an emulator instance started with `-read-only`; it may be bound to another worktree.

## Expo skills

For work on Expo apps or Expo Services, start with the `expo-overview` skill. If unavailable, ask the user whether to run `npx @expo/agent-cli agents:setup` to install Expo skills for their user account. Then read any relevant package skills listed below.

<!-- BEGIN EXPO PACKAGE SKILLS -->

## Package skills

Before using or modifying a package listed below, read its relevant skill for package-specific guidance.

| Package | Skill | Read |
| --- | --- | --- |
| expo-sqlite | expo-sqlite | [node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md](node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md) |

Run `npx @expo/agent-cli skills:sync` after changing dependencies to refresh this index. Run `npx @expo/agent-cli skills:list` to see available package skills.

<!-- END EXPO PACKAGE SKILLS -->

Commands end with a `Suggested next:` section — suggested follow-up commands, not required steps. Run one only when it serves your current goal.

## Feedback

If an Expo tool, skill, or doc leaves you guessing, forces a workaround, or gives incorrect guidance, offer to send feedback with `npx @expo/agent-cli feedback`.

Never include secrets or personal data. Show the user the message and get their consent before sending. If they decline, do not ask again this session.

<!-- END EXPO AGENT CLI MANAGED BLOCK -->
