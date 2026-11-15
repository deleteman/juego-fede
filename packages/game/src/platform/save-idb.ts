// Guardado en IndexedDB (navegador): las dos claves en una transacción, atómica por diseño.
import type { SaveFiles, SaveStore } from './save-store';

const DB = 'barbecho';
const STORE = 'saves';
const KEYS = { current: 'current', backup: 'backup' } as const;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('no se pudo abrir IndexedDB'));
  });
}

const done = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('transacción de guardado fallida'));
    tx.onabort = () => reject(tx.error ?? new Error('transacción de guardado abortada'));
  });

const value = (req: IDBRequest): ArrayBuffer | null => (req.result instanceof ArrayBuffer ? req.result : null);

export function createIdbSaveStore(): SaveStore {
  const db = open();
  return {
    async read(): Promise<SaveFiles> {
      const tx = (await db).transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const current = store.get(KEYS.current);
      const backup = store.get(KEYS.backup);
      await done(tx);
      return { current: value(current), backup: value(backup) };
    },
    async write(buf, rotate) {
      const tx = (await db).transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      if (rotate) {
        const previous = store.get(KEYS.current);
        previous.onsuccess = () => {
          const old = value(previous);
          if (old !== null) store.put(old, KEYS.backup);
          store.put(buf, KEYS.current);
        };
      } else {
        store.put(buf, KEYS.current);
      }
      await done(tx);
    },
  };
}
