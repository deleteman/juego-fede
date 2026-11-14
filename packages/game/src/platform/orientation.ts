// Orientación por escena: se juega en horizontal; el menú (cuando exista) puede ir en vertical.
// En el APK la cambia @capacitor/screen-orientation; en navegador no hace nada.
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';

export type Orientation = 'landscape' | 'portrait' | 'any';

/** Lo mínimo del plugin que usamos; permite probar sin plataforma nativa. */
export type OrientationPort = {
  lock(orientation: 'landscape' | 'portrait'): Promise<void>;
  unlock(): Promise<void>;
};

export type OrientationControl = { set(orientation: Orientation): void };

/** `port` null (navegador) = no hace nada. Ignora repeticiones y errores del plugin. */
export function createOrientation(port: OrientationPort | null): OrientationControl {
  let current: Orientation | null = null;
  return {
    set(orientation) {
      if (port === null || orientation === current) return;
      current = orientation;
      const done = orientation === 'any' ? port.unlock() : port.lock(orientation);
      // Sin orientación forzada el juego sigue funcionando (FIT con letterbox): no es un error fatal.
      done.catch(() => {
        current = null;
      });
    },
  };
}

export function nativeOrientationPort(): OrientationPort | null {
  if (!Capacitor.isNativePlatform()) return null;
  return {
    lock: (orientation) => ScreenOrientation.lock({ orientation }),
    unlock: () => ScreenOrientation.unlock(),
  };
}
