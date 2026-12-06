# PhysicsUniverse

[![CI](https://github.com/evo-dev-solutions/physics-universe/actions/workflows/ci.yml/badge.svg)](https://github.com/evo-dev-solutions/physics-universe/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)
[![Zero runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen.svg)](package.json)

**PhysicsUniverse is a physics laboratory in the browser.** Launch a projectile, swing a pendulum, bounce a spring and collide balls, then compare what the simulation measures with the textbook formulas. Everything runs locally with no dependencies.

> The models are deliberately simple: point masses, no air unless you add drag, no friction unless you add damping. Measured values are compared with the formulas that describe those models.

Live demo: <https://evo-dev-solutions.netlify.app/physics-universe/> (English by default, French via the **FR** button or `?lang=fr`).

![PhysicsUniverse in English](docs/screenshots/desktop.png)

![PhysicsUniverse in French](docs/screenshots/desktop-fr.png)

## Experiments

- **Projectile**: launch speed, angle, gravity and air drag. The dashed parabola is the textbook path without air; the range is checked against the formula.
- **Pendulum**: a non-linear pendulum with damping. The measured period is compared with `2π√(L/g)`, which is only exact for small angles.
- **Spring**: a damped mass on a spring. The measured period is compared with `2π√(m/k)`.
- **Collisions**: balls in a box with adjustable restitution. Total momentum and kinetic energy are measured live.

Every experiment has play, step, reset and speed controls, and an energy plot that shows what is conserved.

## Quick start

```bash
npm install
npm run dev        # watch build into dist/
npm run build      # production build
npm test           # unit tests (node:test)
npm run test:e2e   # browser tests (Playwright; set CHROME_PATH to use a local Chrome)
npm run check      # typecheck, lint, unit tests, build, e2e
```

## Design

| Part        | File                         | Notes                                                                    |
| ----------- | ---------------------------- | ------------------------------------------------------------------------ |
| Numerics    | `src/physics.ts`             | RK4 step, the four models, collision impulses, measured periods          |
| Experiments | `src/experiments.ts`         | parameters, drawing, readouts and energy for each experiment             |
| Interface   | `src/main.ts`, `src/i18n.ts` | all text is set with `textContent`; the experiment is in the URL (`?x=`) |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the equations and the test plan.

## Limits

- Point masses in two dimensions; no rotation, no friction between balls and walls, no relativity.
- The collision box is perfectly elastic at the walls, so only ball–ball contacts change energy.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and run `npm run check` first. Security reports: see [SECURITY.md](SECURITY.md).

## Licence

MIT. See [LICENSE](LICENSE).

Open source by Evo Dev Solutions: Engineering the extraordinary.
