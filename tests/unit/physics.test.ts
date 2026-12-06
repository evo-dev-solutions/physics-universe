import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../../src/physics';

const rel = (a: number, b: number): number => Math.abs(a - b) / Math.abs(b);

test('RK4 integrates exponential decay accurately', () => {
  let y = [1];
  for (let i = 0; i < 100; i++) y = P.rk4(([v = 0]) => [-v], y, i * 0.01, 0.01);
  assert.ok(rel(y[0] ?? 0, Math.exp(-1)) < 1e-8);
});

function fly(p: P.ProjectileParams): P.ProjectileState {
  let s = P.projectileInit(p);
  for (let i = 0; i < 100000 && !s.landed; i++) s = P.projectileStep(s, p, 0.002);
  return s;
}

test('projectile without drag matches the textbook range, height and time', () => {
  const p = { speed: 20, angle: 45, gravity: 9.8, drag: 0 };
  const s = fly(p);
  const a = P.projectileAnalytic(p);
  assert.ok(rel(s.x, a.range) < 0.002, `${s.x} vs ${a.range}`);
  assert.ok(rel(s.maxY, a.height) < 0.002);
  assert.ok(rel(s.t, a.time) < 0.002);
});

test('45 degrees gives the longest range without drag', () => {
  const r = (angle: number): number => P.projectileAnalytic({ speed: 20, angle, gravity: 9.8, drag: 0 }).range;
  assert.ok(r(45) > r(40) && r(45) > r(50));
});

test('air drag shortens the range', () => {
  const free = fly({ speed: 30, angle: 45, gravity: 9.8, drag: 0 });
  const air = fly({ speed: 30, angle: 45, gravity: 9.8, drag: 0.02 });
  assert.ok(air.x < free.x * 0.9);
});

function swing(p: P.PendulumParams, seconds: number): P.PendulumState {
  let s = P.pendulumInit(p);
  for (let i = 0; i < seconds / 0.001; i++) s = P.pendulumStep(s, p, 0.001);
  return s;
}

test('small-angle pendulum period matches 2π√(L/g)', () => {
  const p = { length: 1, angle: 3, gravity: 9.81, damping: 0 };
  const T = P.measuredPeriod(swing(p, 12).crossings);
  assert.ok(T !== null && rel(T, P.smallAnglePeriod(1, 9.81)) < 0.002, String(T));
});

test('large-angle pendulum period is longer than the small-angle formula', () => {
  const p = { length: 1, angle: 90, gravity: 9.81, damping: 0 };
  const T = P.measuredPeriod(swing(p, 12).crossings) ?? 0;
  // Exact value for 90°: T ≈ 1.18034 × T0.
  assert.ok(rel(T, 1.18034 * P.smallAnglePeriod(1, 9.81)) < 0.003, String(T));
});

test('undamped pendulum conserves energy; damping removes it', () => {
  const p = { length: 2, angle: 60, gravity: 9.8, damping: 0 };
  const e0 = P.pendulumEnergy(P.pendulumInit(p), p);
  const e1 = P.pendulumEnergy(swing(p, 10), p);
  assert.ok(rel(e1.kinetic + e1.potential, e0.kinetic + e0.potential) < 1e-5);
  const d = { ...p, damping: 0.5 };
  const e2 = P.pendulumEnergy(swing(d, 10), d);
  assert.ok(e2.kinetic + e2.potential < 0.1 * (e0.kinetic + e0.potential));
});

test('spring period matches 2π√(m/k) and does not depend on amplitude', () => {
  for (const amplitude of [0.1, 0.9]) {
    const p = { mass: 2, stiffness: 50, damping: 0, amplitude };
    let s = P.springInit(p);
    for (let i = 0; i < 10000; i++) s = P.springStep(s, p, 0.001);
    const T = P.measuredPeriod(s.crossings) ?? 0;
    assert.ok(rel(T, P.springPeriod(p)) < 0.001, String(T));
  }
});

test('elastic collision conserves momentum and kinetic energy', () => {
  const a = { x: 0, y: 0, vx: 2, vy: 0.5, r: 0.5, m: 1 };
  const b = { x: 0.9, y: 0.1, vx: -1, vy: 0, r: 0.5, m: 3 };
  const before = P.totals([a, b]);
  assert.equal(P.collide(a, b, 1), true);
  const after = P.totals([a, b]);
  assert.ok(Math.abs(after.px - before.px) < 1e-9 && Math.abs(after.py - before.py) < 1e-9);
  assert.ok(rel(after.kinetic, before.kinetic) < 1e-9);
});

test('perfectly inelastic collision conserves momentum but loses energy', () => {
  const a = { x: 0, y: 0, vx: 2, vy: 0, r: 0.5, m: 1 };
  const b = { x: 0.9, y: 0, vx: 0, vy: 0, r: 0.5, m: 1 };
  const before = P.totals([a, b]);
  P.collide(a, b, 0);
  const after = P.totals([a, b]);
  assert.ok(Math.abs(after.px - before.px) < 1e-9);
  assert.ok(Math.abs(a.vx - b.vx) < 1e-9, 'they move together');
  assert.ok(rel(after.kinetic, before.kinetic / 2) < 1e-9);
});

test('balls stay inside the box and an elastic box keeps its kinetic energy', () => {
  const p = { count: 15, restitution: 1, speed: 3, seed: 3 };
  let s = P.collisionInit(p);
  const k0 = P.totals(s.balls).kinetic;
  for (let i = 0; i < 2000; i++) s = P.collisionStep(s, p, 0.004);
  for (const b of s.balls) {
    assert.ok(b.x >= b.r - 1e-9 && b.x <= s.width - b.r + 1e-9);
    assert.ok(b.y >= b.r - 1e-9 && b.y <= s.height - b.r + 1e-9);
  }
  assert.ok(s.hits > 0);
  assert.ok(rel(P.totals(s.balls).kinetic, k0) < 1e-6);
});

test('the same seed always gives the same box', () => {
  const p = { count: 8, restitution: 1, speed: 2, seed: 42 };
  assert.deepEqual(P.collisionInit(p), P.collisionInit(p));
  assert.notDeepEqual(P.collisionInit(p), P.collisionInit({ ...p, seed: 43 }));
});
