import type { CapacitorConfig } from '@capacitor/cli';

// El mismo build de Vite que se sirve en navegador, empaquetado para el teléfono.
const config: CapacitorConfig = {
  appId: 'com.barbecho.app',
  appName: 'Barbecho',
  webDir: '../../packages/game/dist',
  android: { backgroundColor: '#472d3c' },
};

export default config;
