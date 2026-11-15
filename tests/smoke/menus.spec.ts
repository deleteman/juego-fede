import { expect, test } from '@playwright/test';

/** 200×: el atardecer (20:00) llega en ~2,5 s de reloj real. */
const TIMESCALE = 200;
const DRIVER_NOISE = /GL Driver Message/;

test('abre el menú del atardecer al caer la noche y se cierra con Escape sin errores', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (DRIVER_NOISE.test(msg.text())) return;
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));

  await page.goto(`/?seed=7&new=1&timescale=${TIMESCALE}`);
  await expect(page.locator('body[data-first-frame]')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('body[data-menu="dusk"]')).toHaveCount(1, { timeout: 15_000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('body[data-menu=""]')).toHaveCount(1);
  expect(problems).toEqual([]);
});
