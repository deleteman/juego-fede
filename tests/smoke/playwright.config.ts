import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Construye el juego y lo sirve con `vite preview`: el smoke prueba el build real, no el dev server.
// Con VITE_DEVTOOLS=1 (el mismo build que el APK de pruebas) para poder usar `?timescale=`.
export default defineConfig({
  testDir: '.',
  reporter: 'dot',
  timeout: 30_000,
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `VITE_DEVTOOLS=1 pnpm build && pnpm --filter @barbecho/game exec vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'ignore',
  },
});
