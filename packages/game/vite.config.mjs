import { defineConfig } from 'vite';

export default defineConfig({
  // El worker de la sim importa módulos: necesita formato ES.
  worker: { format: 'es' },
  // Phaser solo ya ocupa ~1,4 MB minificado; el aviso por defecto (500 kB) no aporta nada.
  build: { target: 'es2023', assetsInlineLimit: 0, chunkSizeWarningLimit: 1600 },
  server: { host: true },
});
