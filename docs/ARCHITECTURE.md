# Architecture

## Integrator

All ODEs are solved with classical fourth-order Runge–Kutta at a fixed step (5 ms for the projectile, 2 ms for the pendulum and spring, 4 ms for collisions). The interface runs as many steps as the elapsed frame time requires, scaled by the speed control.

## Models

| Experiment | State                 | Equations                                                                                            |
| ---------- | --------------------- | ---------------------------------------------------------------------------------------------------- |
| Projectile | x, y, vx, vy          | ẍ = −k v vₓ, ÿ = −g − k v v_y, with v = √(vₓ² + v_y²) and k the drag per unit mass                   |
| Pendulum   | θ, ω                  | θ̈ = −(g/L) sin θ − c ω                                                                               |
| Spring     | x, v                  | ẍ = (−k x − c v) / m                                                                                 |
| Collisions | positions, velocities | impulse j = −(1 + e)(v_rel·n) / (1/m_a + 1/m_b) along the contact normal, plus overlap split by mass |

Analytic references: range R = v² sin 2θ / g, peak H = (v sin θ)² / 2g, small-angle period 2π√(L/g), spring period 2π√(m/k).

## Measured periods

Each zero crossing of the angle (pendulum) or of the position (spring) is recorded with linear interpolation; the period is the mean spacing between successive crossings. The first crossing is excluded from the mean only in the sense that the mean is taken over all intervals, so it converges as the run gets longer.

## Tests

| Layer             | What it checks                                                                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit: physics     | RK4 accuracy; projectile range, height and time against formulas; drag shortens range; pendulum period at small and 90° amplitude; energy conservation and damping; spring period independent of amplitude; elastic and inelastic collisions; walls and energy in an elastic box; deterministic layout |
| Unit: experiments | translated names and readouts for every experiment; finite energy after stepping                                                                                                                                                                                                                       |
| Unit: i18n        | equal dictionary keys, every translation non-empty                                                                                                                                                                                                                                                     |
| E2E               | boot without errors, projectile lands at the theoretical range, pendulum stepping and reset, collisions tab, French switch                                                                                                                                                                             |

## Risks

- Collisions are resolved one pair at a time with a single impulse pass, so very dense boxes can show small overlaps.
- The large-angle pendulum test uses the exact 90° period factor 1.18034, which is a known constant of the elliptic integral.
