// Flat config. La parte que importa es el bloque de packages/sim: la pureza de la simulación
// la garantiza el lint, no la buena voluntad. Claude Code completa el resto en el hito 0.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'packages/content/generated/**',
      'apps/mobile/android/**',
      'apps/mobile/ios/**',
      '.bench/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      'no-console': 'warn',
    },
  },
  {
    // La simulación es pura: ni reloj, ni azar global, ni DOM, ni motor.
    files: ['packages/sim/**/*.ts'],
    rules: {
      'no-console': 'error',
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: 'La sim no lee el reloj: usa world.tick.' },
        { name: 'setTimeout', message: 'Sin temporizadores: todo ocurre en el tick.' },
        { name: 'setInterval', message: 'Sin temporizadores: todo ocurre en el tick.' },
        { name: 'requestAnimationFrame', message: 'La sim no sabe de frames.' },
        { name: 'performance', message: 'Medir en benchmarks, no en la sim.' },
        { name: 'fetch', message: 'La sim no hace IO.' },
        { name: 'window', message: 'La sim no conoce el DOM.' },
        { name: 'document', message: 'La sim no conoce el DOM.' },
        { name: 'localStorage', message: 'La sim no persiste nada; serialize() devuelve bytes.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Usa ctx.rng (determinismo).' },
        { object: 'Date', property: 'now', message: 'Usa world.tick.' },
        {
          object: 'JSON',
          property: 'parse',
          message: 'El contenido llega ya parseado y congelado desde @barbecho/content.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['phaser', 'phaser/*'], message: 'La sim no importa el motor.' },
            {
              group: ['@barbecho/game', '@barbecho/game/*'],
              message: 'La dependencia va de game a sim, nunca al revés.',
            },
            { group: ['@capacitor/*'], message: 'La plataforma vive en game.' },
            {
              group: ['node:*', 'fs', 'path', 'os'],
              message: 'La sim corre igual en worker, navegador y Node: sin APIs de Node.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      '**/*.test.ts',
      '**/*.bench.ts',
      'tests/**/*.ts',
      'packages/tools/**/*.{ts,mjs}',
      'packages/content/scripts/**/*.ts',
    ],
    rules: { 'no-console': 'off' },
  },
  {
    // Scripts JS (hooks, configs): sin reglas tipadas (no hay tipos que comprobar) y con globals de Node.
    files: ['**/*.{js,mjs}'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      globals: { process: 'readonly', console: 'readonly' },
    },
  },
);
