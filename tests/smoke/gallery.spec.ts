import { expect, test } from '@playwright/test';

const DRIVER_NOISE = /GL Driver Message/;

test('abre las tres páginas de la galería del kit de UI sin errores de consola', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (DRIVER_NOISE.test(msg.text())) return;
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));

  for (const n of [1, 2, 3]) {
    await page.goto(`/?seed=7&new=1&ui=gallery&page=${n}`);
    await expect(page.locator('body[data-ui-gallery="ready"]')).toHaveCount(1, { timeout: 10_000 });
    await expect(page.locator('body[data-first-frame]')).toHaveCount(1, { timeout: 10_000 });
  }
  expect(problems).toEqual([]);
});
