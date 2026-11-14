// Sacar texto del teléfono sin USB: hoja de compartir nativa en el APK, portapapeles en navegador.
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

export type ShareResult = 'shared' | 'copied' | 'unavailable';

export async function shareText(title: string, text: string): Promise<ShareResult> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, dialogTitle: title });
      return 'shared';
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    // Cancelado o sin permiso: el texto sigue en pantalla para una captura.
    return 'unavailable';
  }
}
