// Numerical core: RK4 integration and the four experiments as pure functions on plain state objects. SI units.

export type Deriv = (y: readonly number[], t: number) => number[];

/** One classical Runge–Kutta step of size h. */
export function rk4(f: Deriv, y: readonly number[], t: number, h: number): number[] {
  const add = (a: readonly number[], b: readonly number[], k: number): number[] => a.map((v, i) => v + k * (b[i] ?? 0));
  const k1 = f(y, t);
  const k2 = f(add(y, k1, h / 2), t + h / 2);
  const k3 = f(add(y, k2, h / 2), t + h / 2);
  const k4 = f(add(y, k3, h), t + h);
  return y.map((v, i) => v + (h / 6) * ((k1[i] ?? 0) + 2 * (k2[i] ?? 0) + 2 * (k3[i] ?? 0) + (k4[i] ?? 0)));
}

// ---------- Projectile ----------

export interface ProjectileParams {
  speed: number; // m/s
  angle: number; // degrees
  gravity: number; // m/s²
  drag: number; // quadratic drag per unit mass, 1/m
}

export interface ProjectileState {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  landed: boolean;
  maxY: number;
  trail: Array<[number, number]>;
}

export function projectileInit(p: ProjectileParams): ProjectileState {
  const a = (p.angle * Math.PI) / 180;
  return { t: 0, x: 0, y: 0, vx: p.speed * Math.cos(a), vy: p.speed * Math.sin(a), landed: false, maxY: 0, trail: [[0, 0]] };
}

export function projectileStep(s: ProjectileState, p: ProjectileParams, dt: number): ProjectileState {
  if (s.landed) return s;
  const f: Deriv = ([, , vx = 0, vy = 0]) => {
    const v = Math.hypot(vx, vy);
    return [vx, vy, -p.drag * v * vx, -p.gravity - p.drag * v * vy];
  };
  const [x = 0, y = 0, vx = 0, vy = 0] = rk4(f, [s.x, s.y, s.vx, s.vy], s.t, dt);
  const next: ProjectileState = { ...s, t: s.t + dt, x, y, vx, vy, maxY: Math.max(s.maxY, y), trail: s.trail };
  if (y < 0 && s.t > 0) {
    // Linear interpolation back to the ground for the landing point.
    const k = s.y / (s.y - y);
    next.x = s.x + (x - s.x) * k;
    next.y = 0;
    next.t = s.t + dt * k;
    next.landed = true;
  }
  next.trail = [...s.trail, [next.x, next.y]];
  return next;
}

/** Range and peak height without air resistance. */
export function projectileAnalytic(p: ProjectileParams): { range: number; height: number; time: number } {
  const a = (p.angle * Math.PI) / 180;
  return {
    range: (p.speed ** 2 * Math.sin(2 * a)) / p.gravity,
    height: (p.speed * Math.sin(a)) ** 2 / (2 * p.gravity),
    time: (2 * p.speed * Math.sin(a)) / p.gravity,
  };
}

// ---------- Pendulum ----------

export interface PendulumParams {
  length: number; // m
  angle: number; // initial angle, degrees
  gravity: number;
  damping: number; // 1/s
}

export interface PendulumState {
  t: number;
  theta: number;
  omega: number;
  /** Times when theta crossed zero going positive, for period measurement. */
  crossings: number[];
}

export function pendulumInit(p: PendulumParams): PendulumState {
  return { t: 0, theta: (p.angle * Math.PI) / 180, omega: 0, crossings: [] };
}

export function pendulumStep(s: PendulumState, p: PendulumParams, dt: number): PendulumState {
  const f: Deriv = ([th = 0, om = 0]) => [om, -(p.gravity / p.length) * Math.sin(th) - p.damping * om];
  const [theta = 0, omega = 0] = rk4(f, [s.theta, s.omega], s.t, dt);
  const crossings = s.theta < 0 && theta >= 0 ? [...s.crossings, s.t + dt * (-s.theta / (theta - s.theta))] : s.crossings;
  return { t: s.t + dt, theta, omega, crossings };
}

export function pendulumEnergy(s: PendulumState, p: PendulumParams, mass = 1): { kinetic: number; potential: number } {
  return {
    kinetic: 0.5 * mass * (p.length * s.omega) ** 2,
    potential: mass * p.gravity * p.length * (1 - Math.cos(s.theta)),
  };
}

export function smallAnglePeriod(length: number, gravity: number): number {
  return 2 * Math.PI * Math.sqrt(length / gravity);
}

/** Mean time between successive upward zero crossings, or null before two crossings. */
export function measuredPeriod(crossings: readonly number[]): number | null {
  if (crossings.length < 2) return null;
  const first = crossings[0] ?? 0;
  const last = crossings[crossings.length - 1] ?? 0;
  return (last - first) / (crossings.length - 1);
}

// ---------- Spring ----------

export interface SpringParams {
  mass: number; // kg
  stiffness: number; // N/m
  damping: number; // N·s/m
  amplitude: number; // initial displacement, m
}

export interface SpringState {
  t: number;
  x: number;
  v: number;
  crossings: number[];
}

export function springInit(p: SpringParams): SpringState {
  return { t: 0, x: p.amplitude, v: 0, crossings: [] };
}

export function springStep(s: SpringState, p: SpringParams, dt: number): SpringState {
  const f: Deriv = ([x = 0, v = 0]) => [v, (-p.stiffness * x - p.damping * v) / p.mass];
  const [x = 0, v = 0] = rk4(f, [s.x, s.v], s.t, dt);
  const crossings = s.x < 0 && x >= 0 ? [...s.crossings, s.t + dt * (-s.x / (x - s.x))] : s.crossings;
  return { t: s.t + dt, x, v, crossings };
}

export function springEnergy(s: SpringState, p: SpringParams): { kinetic: number; potential: number } {
  return { kinetic: 0.5 * p.mass * s.v ** 2, potential: 0.5 * p.stiffness * s.x ** 2 };
}

export function springPeriod(p: SpringParams): number {
  return 2 * Math.PI * Math.sqrt(p.mass / p.stiffness);
}

// ---------- Collisions ----------

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  m: number;
}

export interface CollisionParams {
  count: number;
  restitution: number; // 0 = perfectly inelastic, 1 = elastic
  speed: number; // initial speed scale, m/s
  seed: number;
}

export interface CollisionState {
  t: number;
  balls: Ball[];
  width: number;
  height: number;
  hits: number;
}

/** Small deterministic PRNG (mulberry32) so a seed always gives the same box. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function collisionInit(p: CollisionParams, width = 10, height = 6): CollisionState {
  const rnd = prng(p.seed);
  const balls: Ball[] = [];
  let tries = 0;
  while (balls.length < p.count && tries++ < 5000) {
    const r = 0.25 + rnd() * 0.3;
    const b: Ball = {
      r,
      m: r * r * 10,
      x: r + rnd() * (width - 2 * r),
      y: r + rnd() * (height - 2 * r),
      vx: (rnd() * 2 - 1) * p.speed,
      vy: (rnd() * 2 - 1) * p.speed,
    };
    if (balls.every((o) => Math.hypot(o.x - b.x, o.y - b.y) > o.r + b.r + 0.02)) balls.push(b);
  }
  return { t: 0, balls, width, height, hits: 0 };
}

/** Resolves one pair: positional separation plus an impulse along the contact normal. Returns true on contact. */
export function collide(a: Ball, b: Ball, e: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d >= a.r + b.r) return false;
  const nx = dx / d;
  const ny = dy / d;
  const overlap = a.r + b.r - d;
  const total = a.m + b.m;
  a.x -= nx * overlap * (b.m / total);
  a.y -= ny * overlap * (b.m / total);
  b.x += nx * overlap * (a.m / total);
  b.y += ny * overlap * (a.m / total);
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel > 0) return true; // already separating
  const j = (-(1 + e) * rel) / (1 / a.m + 1 / b.m);
  a.vx -= (j / a.m) * nx;
  a.vy -= (j / a.m) * ny;
  b.vx += (j / b.m) * nx;
  b.vy += (j / b.m) * ny;
  return true;
}

/** Advances the box; walls are perfectly elastic so that only ball–ball contacts change the totals. */
export function collisionStep(s: CollisionState, p: CollisionParams, dt: number): CollisionState {
  const balls = s.balls.map((b) => ({ ...b }));
  let hits = s.hits;
  for (const b of balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < b.r) [b.x, b.vx] = [b.r, Math.abs(b.vx)];
    if (b.x > s.width - b.r) [b.x, b.vx] = [s.width - b.r, -Math.abs(b.vx)];
    if (b.y < b.r) [b.y, b.vy] = [b.r, Math.abs(b.vy)];
    if (b.y > s.height - b.r) [b.y, b.vy] = [s.height - b.r, -Math.abs(b.vy)];
  }
  for (let i = 0; i < balls.length; i++) {
    for (let k = i + 1; k < balls.length; k++) {
      const a = balls[i];
      const b = balls[k];
      if (a && b && collide(a, b, p.restitution)) hits++;
    }
  }
  return { ...s, t: s.t + dt, balls, hits };
}

export function totals(balls: readonly Ball[]): { px: number; py: number; kinetic: number } {
  let px = 0;
  let py = 0;
  let kinetic = 0;
  for (const b of balls) {
    px += b.m * b.vx;
    py += b.m * b.vy;
    kinetic += 0.5 * b.m * (b.vx ** 2 + b.vy ** 2);
  }
  return { px, py, kinetic };
}
