// Interface: experiment tabs, parameter sliders, playback, canvas, measurements and an energy history plot.
import { applyStatic, detectLang, lang, onLang, setLang, t } from './i18n';
import { EXPERIMENTS, defaults, type Colors, type Experiment } from './experiments';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing #${id}`);
  return node as T;
};

const HISTORY = 400;

let exp: Experiment = EXPERIMENTS[0] as Experiment;
let values: Record<string, number> = defaults(exp);
let sim: unknown = exp.init(values);
let playing = false;
let speed = 1;
let frame = 0;
let last = 0;
let energyLog: Array<{ kinetic: number; potential: number }> = [];

const canvas = $<HTMLCanvasElement>('stage');
const plot = $<HTMLCanvasElement>('plot');

function colors(): Colors {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string): string => css.getPropertyValue(n).trim();
  return { fg: v('--fg'), muted: v('--muted'), accent: v('--accent'), line: v('--line'), card: v('--card') };
}

function fit(c: HTMLCanvasElement): [CanvasRenderingContext2D | null, number, number] {
  const dpr = devicePixelRatio || 1;
  const w = c.clientWidth || 600;
  const h = c.clientHeight || 300;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const ctx = c.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx?.clearRect(0, 0, w, h);
  return [ctx, w, h];
}

function fmt(v: number | null, digits = 2): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return v.toLocaleString(lang() === 'fr' ? 'fr-FR' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function drawPlot(c: Colors): void {
  const [ctx, w, h] = fit(plot);
  if (!ctx || !energyLog.length) return;
  const max = Math.max(1e-9, ...energyLog.map((e) => e.kinetic + e.potential));
  const series: Array<[keyof (typeof energyLog)[number] | 'total', string]> = [
    ['kinetic', c.accent],
    ['potential', c.muted],
    ['total', c.fg],
  ];
  for (const [key, color] of series) {
    ctx.strokeStyle = color;
    ctx.lineWidth = key === 'total' ? 2 : 1.5;
    ctx.beginPath();
    energyLog.forEach((e, i) => {
      const val = key === 'total' ? e.kinetic + e.potential : e[key];
      const x = (i / (HISTORY - 1)) * w;
      const y = h - 4 - (val / max) * (h - 8);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
}

function render(): void {
  const c = colors();
  const [ctx, w, h] = fit(canvas);
  if (ctx) exp.draw(ctx, sim, values, w, h, c);
  drawPlot(c);
  const dl = $('readouts');
  dl.replaceChildren();
  for (const r of exp.readouts(sim, values)) {
    const dt = document.createElement('dt');
    dt.textContent = t(r.key);
    const dd = document.createElement('dd');
    dd.dataset['key'] = r.key;
    dd.textContent = `${fmt(r.value, r.digits)}${r.unit ? ' ' + r.unit : ''}`;
    dl.append(dt, dd);
  }
  $('state').textContent = exp.done(sim) ? t('finished') : playing ? t('running') : t('paused');
}

function advance(seconds: number): void {
  const steps = Math.max(1, Math.round(seconds / exp.dt));
  for (let i = 0; i < steps && !exp.done(sim); i++) sim = exp.step(sim, values);
  energyLog.push(exp.energy(sim, values));
  if (energyLog.length > HISTORY) energyLog = energyLog.slice(-HISTORY);
  if (exp.done(sim)) setPlaying(false);
}

function loop(now: number): void {
  frame = 0;
  if (!playing) return;
  const elapsed = Math.min(0.05, (now - last) / 1000);
  last = now;
  advance(elapsed * speed);
  render();
  frame = requestAnimationFrame(loop);
}

function setPlaying(on: boolean): void {
  playing = on;
  $('play').textContent = t(on ? 'pause' : 'play');
  $('play').setAttribute('aria-pressed', String(on));
  if (on && !frame) {
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
}

function reset(): void {
  setPlaying(false);
  sim = exp.init(values);
  energyLog = [exp.energy(sim, values), exp.energy(sim, values)];
  render();
}

function renderParams(): void {
  const box = $('params');
  box.replaceChildren();
  for (const p of exp.params) {
    const label = document.createElement('label');
    label.className = 'param';
    const name = document.createElement('span');
    name.textContent = t('p_' + p.key);
    const out = document.createElement('output');
    const input = document.createElement('input');
    input.type = 'range';
    input.id = 'p-' + p.key;
    input.min = String(p.min);
    input.max = String(p.max);
    input.step = String(p.step);
    input.value = String(values[p.key] ?? p.value);
    const show = (): void => {
      out.textContent = `${fmt(Number(input.value), p.step < 1 ? (String(p.step).split('.')[1]?.length ?? 1) : 0)}${p.unit ? ' ' + p.unit : ''}`;
    };
    show();
    input.addEventListener('input', () => {
      values[p.key] = Number(input.value);
      show();
      reset();
    });
    label.append(name, out, input);
    box.append(label);
  }
}

function renderTabs(): void {
  const box = $('tabs');
  box.replaceChildren();
  for (const e of EXPERIMENTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.role = 'tab';
    b.id = 'tab-' + e.id;
    b.setAttribute('aria-selected', String(e === exp));
    b.textContent = t('x_' + e.id);
    b.addEventListener('click', () => choose(e));
    box.append(b);
  }
  $('explain').textContent = t('e_' + exp.id);
}

function choose(e: Experiment): void {
  exp = e;
  values = defaults(e);
  const p = new URLSearchParams(location.search);
  p.set('x', e.id);
  globalThis.history.replaceState(null, '', `${location.pathname}?${p.toString()}`);
  renderTabs();
  renderParams();
  reset();
}

function renderAll(): void {
  applyStatic();
  renderTabs();
  renderParams();
  $('play').textContent = t(playing ? 'pause' : 'play');
  render();
}

function boot(): void {
  setLang(detectLang());
  const want = new URLSearchParams(location.search).get('x');
  const found = EXPERIMENTS.find((e) => e.id === want);
  if (found) {
    exp = found;
    values = defaults(found);
    sim = exp.init(values);
  }
  energyLog = [exp.energy(sim, values), exp.energy(sim, values)];
  $('play').addEventListener('click', () => setPlaying(!playing));
  $('step').addEventListener('click', () => {
    setPlaying(false);
    advance(0.05);
    render();
  });
  $('reset').addEventListener('click', reset);
  $<HTMLSelectElement>('speed').addEventListener('change', (ev) => {
    speed = Number((ev.target as HTMLSelectElement).value);
  });
  $('lang').addEventListener('click', () => setLang(lang() === 'en' ? 'fr' : 'en'));
  onLang(renderAll);
  addEventListener('resize', render);
  renderAll();

  const dlg = $<HTMLDialogElement>('onboard');
  if (!localStorage.getItem('physics-universe:onboarded') && typeof dlg.showModal === 'function') {
    dlg.showModal();
    dlg.addEventListener('close', () => {
      try {
        localStorage.setItem('physics-universe:onboarded', '1');
      } catch {
        // ignore blocked storage
      }
    });
  }
  document.body.dataset['ready'] = 'true';
}

boot();
