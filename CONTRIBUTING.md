# Contributing to PhysicsUniverse

Thanks for helping. Please keep the project small, readable and dependency-free at runtime.

## Before you open a pull request

1. Run `npm ci` then `npm run check`.
2. Run `npm run format` (Prettier 3.8.1).
3. Keep text in both languages: every key in `src/strings.ts` must exist in `en` and `fr`.
4. A new experiment needs a model in `src/physics.ts` with a unit test against a known formula, and an entry in `src/experiments.ts`.

## Style

- TypeScript strict mode, no `any`, no `eval`.
- Pure functions for the physics, with a unit test for each behaviour.
- New visual elements need a keyboard path, an accessible name and a reduced-motion check.
