import { expect, test } from '@playwright/test';

/** 200×: un día de 6.000 ticks pasa en ~3 s de reloj real. */
const TIMESCALE = 200;
const DRIVER_NOISE = /GL Driver Message/;

test('pasa un día completo sin errores de consola con el tiempo acelerado', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (DRIVER_NOISE.test(msg.text())) return;
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));

  await page.goto(`/?seed=7&timescale=${TIMESCALE}`);
  await expect(page.locator('body[data-day="0"]')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('body[data-day="1"]')).toHaveCount(1, { timeout: 15_000 });
  expect(problems).toEqual([]);
});
