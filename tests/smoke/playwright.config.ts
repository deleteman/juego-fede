import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Construye el juego y lo sirve con `vite preview`: el smoke prueba el build real, no el dev server.
export default defineConfig({
  testDir: '.',
  reporter: 'dot',
  timeout: 30_000,
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm build && pnpm --filter @barbecho/game exec vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'ignore',
  },
});
