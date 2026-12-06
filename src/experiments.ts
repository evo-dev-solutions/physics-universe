// The four experiments: parameter definitions, stepping, drawing and measurements, behind one common interface.
import * as P from './physics';

export interface ParamDef {
  key: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit: string;
}

export interface Readout {
  key: string;
  value: number | null;
  unit: string;
  digits?: number;
}

export interface Colors {
  fg: string;
  muted: string;
  accent: string;
  line: string;
  card: string;
}

export interface Experiment {
  id: 'projectile' | 'pendulum' | 'spring' | 'collisions';
  params: ParamDef[];
  /** Fixed physics step in seconds; the interface runs several per frame. */
  dt: number;
  init(v: Record<string, number>): unknown;
  step(s: unknown, v: Record<string, number>): unknown;
  done(s: unknown): boolean;
  time(s: unknown): number;
  draw(ctx: CanvasRenderingContext2D, s: unknown, v: Record<string, number>, w: number, h: number, c: Colors): void;
  readouts(s: unknown, v: Record<string, number>): Readout[];
  /** Kinetic and potential energy (or kinetic only) for the history plot, in joules. */
  energy(s: unknown, v: Record<string, number>): { kinetic: number; potential: number };
}

const num = (v: Record<string, number>, k: string): number => v[k] ?? 0;

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

const projParams = (v: Record<string, number>): P.ProjectileParams => ({
  speed: num(v, 'speed'),
  angle: num(v, 'angle'),
  gravity: num(v, 'gravity'),
  drag: num(v, 'drag'),
});

const projectile: Experiment = {
  id: 'projectile',
  dt: 0.005,
  params: [
    { key: 'speed', min: 5, max: 60, step: 1, value: 25, unit: 'm/s' },
    { key: 'angle', min: 5, max: 85, step: 1, value: 45, unit: '°' },
    { key: 'gravity', min: 1.6, max: 24.8, step: 0.1, value: 9.8, unit: 'm/s²' },
    { key: 'drag', min: 0, max: 0.1, step: 0.005, value: 0, unit: '1/m' },
  ],
  init: (v) => P.projectileInit(projParams(v)),
  step: (s, v) => P.projectileStep(s as P.ProjectileState, projParams(v), 0.005),
  done: (s) => (s as P.ProjectileState).landed,
  time: (s) => (s as P.ProjectileState).t,
  draw(ctx, raw, v, w, h, c) {
    const s = raw as P.ProjectileState;
    const a = P.projectileAnalytic(projParams(v));
    const span = Math.max(a.range, 10) * 1.1;
    const k = Math.min((w - 40) / span, (h - 40) / Math.max(a.height * 1.2, span * 0.3));
    const X = (x: number): number => 20 + x * k;
    const Y = (y: number): number => h - 20 - y * k;
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Y(0));
    ctx.lineTo(w, Y(0));
    ctx.stroke();
    // Analytic parabola (no drag) as a dashed reference.
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = c.muted;
    ctx.beginPath();
    const p = projParams(v);
    const rad = (p.angle * Math.PI) / 180;
    for (let i = 0; i <= 80; i++) {
      const t = (a.time * i) / 80;
      const x = p.speed * Math.cos(rad) * t;
      const y = p.speed * Math.sin(rad) * t - 0.5 * p.gravity * t * t;
      if (i === 0) ctx.moveTo(X(x), Y(y));
      else ctx.lineTo(X(x), Y(Math.max(0, y)));
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    s.trail.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
    ctx.stroke();
    ctx.fillStyle = c.accent;
    circle(ctx, X(s.x), Y(s.y), 6);
  },
  readouts(raw, v) {
    const s = raw as P.ProjectileState;
    const a = P.projectileAnalytic(projParams(v));
    return [
      { key: 'rTime', value: s.t, unit: 's', digits: 2 },
      { key: 'rDistance', value: s.x, unit: 'm', digits: 1 },
      { key: 'rPeak', value: s.maxY, unit: 'm', digits: 1 },
      { key: 'rRangeTheory', value: a.range, unit: 'm', digits: 1 },
      { key: 'rSpeedNow', value: Math.hypot(s.vx, s.vy), unit: 'm/s', digits: 1 },
    ];
  },
  energy(raw, v) {
    const s = raw as P.ProjectileState;
    return { kinetic: 0.5 * (s.vx ** 2 + s.vy ** 2), potential: num(v, 'gravity') * s.y };
  },
};

const pendParams = (v: Record<string, number>): P.PendulumParams => ({
  length: num(v, 'length'),
  angle: num(v, 'angle'),
  gravity: num(v, 'gravity'),
  damping: num(v, 'damping'),
});

const pendulum: Experiment = {
  id: 'pendulum',
  dt: 0.002,
  params: [
    { key: 'length', min: 0.2, max: 5, step: 0.1, value: 2, unit: 'm' },
    { key: 'angle', min: 1, max: 170, step: 1, value: 30, unit: '°' },
    { key: 'gravity', min: 1.6, max: 24.8, step: 0.1, value: 9.8, unit: 'm/s²' },
    { key: 'damping', min: 0, max: 1, step: 0.01, value: 0, unit: '1/s' },
  ],
  init: (v) => P.pendulumInit(pendParams(v)),
  step: (s, v) => P.pendulumStep(s as P.PendulumState, pendParams(v), 0.002),
  done: () => false,
  time: (s) => (s as P.PendulumState).t,
  draw(ctx, raw, v, w, h, c) {
    const s = raw as P.PendulumState;
    const L = num(v, 'length');
    const k = (Math.min(w, h * 1.6) * 0.42) / Math.max(L, 0.5);
    const ox = w / 2;
    const oy = 30;
    const bx = ox + L * k * Math.sin(s.theta);
    const by = oy + L * k * Math.cos(s.theta);
    ctx.strokeStyle = c.line;
    ctx.beginPath();
    ctx.moveTo(ox - 60, oy);
    ctx.lineTo(ox + 60, oy);
    ctx.stroke();
    ctx.strokeStyle = c.fg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    circle(ctx, bx, by, 14);
  },
  readouts(raw, v) {
    const s = raw as P.PendulumState;
    return [
      { key: 'rTime', value: s.t, unit: 's', digits: 2 },
      { key: 'rAngle', value: (s.theta * 180) / Math.PI, unit: '°', digits: 1 },
      { key: 'rPeriodMeasured', value: P.measuredPeriod(s.crossings), unit: 's', digits: 3 },
      { key: 'rPeriodSmall', value: P.smallAnglePeriod(num(v, 'length'), num(v, 'gravity')), unit: 's', digits: 3 },
    ];
  },
  energy: (s, v) => P.pendulumEnergy(s as P.PendulumState, pendParams(v)),
};

const springParams = (v: Record<string, number>): P.SpringParams => ({
  mass: num(v, 'mass'),
  stiffness: num(v, 'stiffness'),
  damping: num(v, 'damping'),
  amplitude: num(v, 'amplitude'),
});

const spring: Experiment = {
  id: 'spring',
  dt: 0.002,
  params: [
    { key: 'mass', min: 0.1, max: 5, step: 0.1, value: 1, unit: 'kg' },
    { key: 'stiffness', min: 1, max: 100, step: 1, value: 20, unit: 'N/m' },
    { key: 'damping', min: 0, max: 5, step: 0.05, value: 0, unit: 'N·s/m' },
    { key: 'amplitude', min: 0.05, max: 1, step: 0.05, value: 0.5, unit: 'm' },
  ],
  init: (v) => P.springInit(springParams(v)),
  step: (s, v) => P.springStep(s as P.SpringState, springParams(v), 0.002),
  done: () => false,
  time: (s) => (s as P.SpringState).t,
  draw(ctx, raw, _v, w, h, c) {
    const s = raw as P.SpringState;
    const k = (w * 0.3) / 1;
    const wall = 30;
    const rest = w / 2;
    const bx = rest + s.x * k;
    const cy = h / 2;
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wall, cy - 60);
    ctx.lineTo(wall, cy + 60);
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rest, cy - 50);
    ctx.lineTo(rest, cy + 50);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = c.fg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wall, cy);
    const coils = 14;
    const end = bx - 25;
    for (let i = 1; i <= coils; i++) ctx.lineTo(wall + ((end - wall) * i) / coils, cy + (i % 2 ? -14 : 14));
    ctx.lineTo(end, cy);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.fillRect(bx - 25, cy - 25, 50, 50);
  },
  readouts(raw, v) {
    const s = raw as P.SpringState;
    return [
      { key: 'rTime', value: s.t, unit: 's', digits: 2 },
      { key: 'rPosition', value: s.x, unit: 'm', digits: 3 },
      { key: 'rPeriodMeasured', value: P.measuredPeriod(s.crossings), unit: 's', digits: 3 },
      { key: 'rPeriodSpring', value: P.springPeriod(springParams(v)), unit: 's', digits: 3 },
    ];
  },
  energy: (s, v) => P.springEnergy(s as P.SpringState, springParams(v)),
};

const collParams = (v: Record<string, number>): P.CollisionParams => ({
  count: Math.round(num(v, 'count')),
  restitution: num(v, 'restitution'),
  speed: num(v, 'speedScale'),
  seed: Math.round(num(v, 'seed')),
});

const collisions: Experiment = {
  id: 'collisions',
  dt: 0.004,
  params: [
    { key: 'count', min: 2, max: 30, step: 1, value: 12, unit: '' },
    { key: 'restitution', min: 0, max: 1, step: 0.05, value: 1, unit: '' },
    { key: 'speedScale', min: 0.5, max: 6, step: 0.5, value: 3, unit: 'm/s' },
    { key: 'seed', min: 1, max: 99, step: 1, value: 7, unit: '' },
  ],
  init: (v) => P.collisionInit(collParams(v)),
  step: (s, v) => P.collisionStep(s as P.CollisionState, collParams(v), 0.004),
  done: () => false,
  time: (s) => (s as P.CollisionState).t,
  draw(ctx, raw, _v, w, h, c) {
    const s = raw as P.CollisionState;
    const k = Math.min((w - 20) / s.width, (h - 20) / s.height);
    const ox = (w - s.width * k) / 2;
    const oy = (h - s.height * k) / 2;
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, s.width * k, s.height * k);
    const maxM = Math.max(...s.balls.map((b) => b.m));
    for (const b of s.balls) {
      ctx.globalAlpha = 0.45 + 0.55 * (b.m / maxM);
      ctx.fillStyle = c.accent;
      circle(ctx, ox + b.x * k, oy + b.y * k, b.r * k);
    }
    ctx.globalAlpha = 1;
  },
  readouts(raw) {
    const s = raw as P.CollisionState;
    const tot = P.totals(s.balls);
    return [
      { key: 'rTime', value: s.t, unit: 's', digits: 2 },
      { key: 'rMomentum', value: Math.hypot(tot.px, tot.py), unit: 'kg·m/s', digits: 3 },
      { key: 'rKinetic', value: tot.kinetic, unit: 'J', digits: 2 },
      { key: 'rHits', value: s.hits, unit: '', digits: 0 },
    ];
  },
  energy: (s) => ({ kinetic: P.totals((s as P.CollisionState).balls).kinetic, potential: 0 }),
};

export const EXPERIMENTS: Experiment[] = [projectile, pendulum, spring, collisions];

export function defaults(e: Experiment): Record<string, number> {
  return Object.fromEntries(e.params.map((p) => [p.key, p.value]));
}
