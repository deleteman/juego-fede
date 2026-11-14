import { defineConfig } from 'vitest/config';

// Simulación larga (tests/sim): fuera de `pnpm test` porque tarda; se corre con `pnpm test:sim`.
export default defineConfig({
  test: {
    reporters: ['dot'],
    include: ['tests/sim/**/*.sim.test.ts'],
    testTimeout: 120_000,
    passWithNoTests: false,
  },
});
