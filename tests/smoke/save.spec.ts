import { expect, test } from '@playwright/test';

/** 200×: el amanecer del día 1 (tick 7.500) llega en ~4 s. */
const URL = '/?seed=7&timescale=200';
const DRIVER_NOISE = /GL Driver Message/;

test('recargar sigue la partida desde el guardado del amanecer', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (DRIVER_NOISE.test(msg.text())) return;
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));

  await page.goto(URL);
  await expect(page.locator('body[data-loaded="new"]')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('body[data-saved-day="1"]')).toHaveCount(1, { timeout: 20_000 });

  await page.reload();
  await expect(page.locator('body[data-loaded="save"]')).toHaveCount(1, { timeout: 10_000 });
  const day = Number(await page.locator('body').getAttribute('data-loaded-day'));
  expect(day).toBeGreaterThanOrEqual(1);
  expect(problems).toEqual([]);
});

test('?new=1 empieza de cero aunque haya guardado', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('body[data-saved-day]')).toHaveCount(1, { timeout: 20_000 });
  await page.goto(`${URL}&new=1`);
  await expect(page.locator('body[data-loaded="new"]')).toHaveCount(1, { timeout: 10_000 });
});
