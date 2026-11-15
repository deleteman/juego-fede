// Segundo plano y vuelta: App.appStateChange en el APK, visibilitychange en el navegador.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export type Lifecycle = { onBackground: () => void; onForeground: () => void };

export function watchLifecycle(handlers: Lifecycle): void {
  if (Capacitor.isNativePlatform()) {
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) handlers.onForeground();
      else handlers.onBackground();
    });
    return;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') handlers.onBackground();
    else handlers.onForeground();
  });
}
