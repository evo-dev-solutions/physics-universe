import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENTS, defaults } from '../../src/experiments';
import { DICTS } from '../../src/strings';

test('every experiment has translated names, parameters and readouts', () => {
  for (const e of EXPERIMENTS) {
    assert.ok(DICTS.en['x_' + e.id] && DICTS.en['e_' + e.id], e.id);
    for (const p of e.params) {
      assert.ok(DICTS.en['p_' + p.key], p.key);
      assert.ok(p.min <= p.value && p.value <= p.max, p.key);
    }
    const s = e.init(defaults(e));
    for (const r of e.readouts(s, defaults(e))) assert.ok(DICTS.en[r.key], r.key);
  }
});

test('every experiment steps forward in time with finite energy', () => {
  for (const e of EXPERIMENTS) {
    const v = defaults(e);
    let s = e.init(v);
    for (let i = 0; i < 200; i++) s = e.step(s, v);
    assert.ok(e.time(s) > 0, e.id);
    const en = e.energy(s, v);
    assert.ok(Number.isFinite(en.kinetic) && Number.isFinite(en.potential), e.id);
  }
});
