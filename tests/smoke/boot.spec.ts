import { expect, test } from '@playwright/test';

/** Presupuesto "Arranque hasta primer frame jugable" (portátil) de docs/PERF-BUDGETS.md, con su tolerancia. */
const BOOT_BUDGET_MS = 1500;
const TOLERANCE = process.env['CI'] === undefined ? 1.5 : 2;
/** Avisos de rendimiento del driver GL de Chrome headless (SwiftShader/ANGLE): no salen del juego. */
const DRIVER_NOISE = /GL Driver Message/;

test('arranca sin errores de consola y dibuja el primer frame', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (DRIVER_NOISE.test(msg.text())) return;
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));

  await page.goto('/?seed=7');
  const body = page.locator('body[data-first-frame]');
  await expect(body).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('canvas')).toBeVisible();

  const bootMs = Number(await body.getAttribute('data-first-frame'));
  console.log(`smoke: primer frame a ${bootMs} ms (presupuesto ${BOOT_BUDGET_MS} ms × ${TOLERANCE})`);
  expect(bootMs).toBeLessThanOrEqual(BOOT_BUDGET_MS * TOLERANCE);
  expect(problems).toEqual([]);
});
