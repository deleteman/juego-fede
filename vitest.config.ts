import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    reporters: ['dot'],
    projects: ['packages/*'],
    passWithNoTests: false,
  },
});
