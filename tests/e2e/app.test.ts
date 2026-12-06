import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import type { Server } from 'node:http';
import { launch, startServer } from './harness';

let server: Server;
let base: string;
let browser: Browser;

before(async () => {
  const s = await startServer();
  server = s.server;
  base = s.url;
  browser = await launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function open(query = ''): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(() => localStorage.setItem('physics-universe:onboarded', '1'));
  await page.goto(base + query);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 15000 });
  return { page, errors };
}

const readout = async (page: Page, key: string): Promise<string> => (await page.textContent(`dd[data-key="${key}"]`)) ?? '';

test('boots without errors on the projectile experiment', async () => {
  const { page, errors } = await open();
  assert.equal(await page.getAttribute('#tab-projectile', 'aria-selected'), 'true');
  assert.match(await readout(page, 'rRangeTheory'), /63\.8 m/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the projectile lands near the theoretical range', async () => {
  const { page } = await open();
  await page.selectOption('#speed', '2');
  await page.click('#play');
  await page.waitForFunction(() => document.getElementById('state')?.textContent === 'Finished', null, { timeout: 15000 });
  const d = parseFloat((await readout(page, 'rDistance')).replace(',', ''));
  assert.ok(Math.abs(d - 63.8) < 0.5, String(d));
  await page.close();
});

test('stepping the pendulum measures time and changing a slider resets it', async () => {
  const { page } = await open('?x=pendulum');
  for (let i = 0; i < 4; i++) await page.click('#step');
  assert.match(await readout(page, 'rTime'), /^0\.20 s/);
  await page.locator('#p-length').fill('4');
  assert.match(await readout(page, 'rTime'), /^0\.00 s/);
  assert.match(await readout(page, 'rPeriodSmall'), /4\.01\d s/);
  await page.close();
});

test('collisions tab shows momentum and counts hits', async () => {
  const { page } = await open();
  await page.click('#tab-collisions');
  assert.match(page.url(), /x=collisions/);
  for (let i = 0; i < 20; i++) await page.click('#step');
  assert.ok(Number(await readout(page, 'rHits')) > 0);
  await page.close();
});

test('the French switch translates the page and persists', async () => {
  const { page } = await open();
  await page.click('#lang');
  assert.equal(await page.getAttribute('html', 'lang'), 'fr');
  assert.match((await page.textContent('#tab-pendulum')) ?? '', /Pendule/);
  await page.reload();
  await page.waitForSelector('body[data-ready="true"]');
  assert.equal(await page.getAttribute('html', 'lang'), 'fr');
  await page.close();
});
