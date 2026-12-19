---
name: sprout-expo-development
description: Use when implementing, debugging, or reviewing features in Sprout's Expo SDK 58 and React Native app.
---

# Sprout Expo Development

Use the project conventions in `AGENTS.md` as the source of truth. This skill adds a focused workflow for changes to this app.

## Before changing code

- Inspect the relevant route, feature module, shared components, theme tokens, tests, and current git changes.
- Confirm the installed Expo and React Native versions from `package.json`.
- For Expo, React Native, and Expo Router APIs, consult the SDK 58 documentation and existing project usage before relying on an API.
- Keep the requested work within the explicitly approved product phase.

## Implementation

- Keep Expo Router files in `src/app` thin; put feature behavior under `src/features`, reusable UI under `src/components`, and shared utilities under `src/lib`.
- Reuse existing theme tokens, components, naming, and testing patterns before introducing new abstractions.
- Prefer official Expo packages and avoid adding dependencies unless the task needs them. Use `npx @expo/agent-cli install <package>` for Expo-compatible packages.
- Configure native behavior through `app.json` or config plugins. Never hand-edit generated `ios/` or `android/` directories.
- Preserve strict TypeScript, accessible controls, and clear error handling. Do not silently hide failures.
- Keep the app's Android/iOS identifiers, scheme, and slug unchanged unless explicitly approved.

## Verification

- Run the smallest relevant test while iterating, then run `npm run typecheck`, `npm run lint`, and `npm test` for a completed code change.
- Run the Expo Doctor command when the change affects Expo configuration or dependencies.
- For navigation or startup changes, verify the Expo development server can start.
- Report checks that could not be run; do not claim device validation unless it happened.
