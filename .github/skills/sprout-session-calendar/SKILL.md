---
name: sprout-session-calendar
description: Use when explicitly planning or implementing Sprout focus sessions, completion notes or photos, history, or calendar activity.
---

# Sprout Session and Calendar Features

Use this skill only when the user explicitly requests work on focus-session functionality or its related completion and calendar experience. The current screens are mockups; do not turn them into product functionality during unrelated UI work.

## Product flow

Sprout's intended flow is to select a task, run a focus session, complete it with a note and optional photo, save the completed session, and show that completion in the user's calendar and history. Treat the completed session as the connection between its task, completion details, and calendar activity.

## Scope and boundaries

- Follow the approved roadmap phase. Do not add timer logic, persistence, notes, photo handling, authentication, backend services, or social features unless the user explicitly requests that phase or capability.
- Keep persistence local-first. When persistence is in scope, use the planned SQLite-backed repository/service boundary; do not query storage directly from screens.
- Keep photos optional and handle denied permissions, missing or unavailable media, and cancellation without losing the rest of the completion.
- Do not assume unspecified product decisions such as timer limits, automatic completion rules, or calendar grouping. Ask when a choice materially affects behavior.

## Behavior and verification

- Preserve clear links between a completed session, its task, note, optional photo reference, completion timestamp, and calendar day.
- Check date boundaries and local-time behavior when mapping sessions onto calendar days.
- Test meaningful user-visible behavior, including a session without a photo and calendar dates with no activity.
- Keep route files thin and follow the project's Expo, TypeScript, accessibility, and testing standards in `AGENTS.md`.
