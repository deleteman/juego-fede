// Elige el SaveStore de la plataforma: Filesystem (Directory.Data) en el APK, IndexedDB en el navegador.
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { createIdbSaveStore } from './save-idb';
import { createFsSaveStore, createMemoryFs, type FsPort, type SaveStore } from './save-store';

const DIR = { directory: Directory.Data } as const;

const capacitorFs: FsPort = {
  async read(path) {
    try {
      const r = await Filesystem.readFile({ path, ...DIR });
      return typeof r.data === 'string' ? r.data : null;
    } catch {
      return null; // no existe
    }
  },
  async write(path, base64) {
    // Sin `encoding`, writeFile y readFile tratan `data` como base64.
    await Filesystem.writeFile({ path, data: base64, ...DIR });
  },
  async remove(path) {
    try {
      await Filesystem.deleteFile({ path, ...DIR });
    } catch {
      // no existía
    }
  },
  async rename(from, to) {
    await Filesystem.rename({ from, to, ...DIR, toDirectory: Directory.Data });
  },
};

export function platformSaveStore(): SaveStore {
  if (Capacitor.isNativePlatform()) return createFsSaveStore(capacitorFs);
  if (typeof indexedDB !== 'undefined') return createIdbSaveStore();
  return createFsSaveStore(createMemoryFs());
}
