// Interfaz única de guardado: Filesystem en el APK, IndexedDB en el navegador, memoria en tests.
// El contenido es el binario de serialize (ADR 0002), sin interpretar: lo valida el worker al cargar.

export type SaveFiles = { readonly current: ArrayBuffer | null; readonly backup: ArrayBuffer | null };

export type SaveStore = {
  read(): Promise<SaveFiles>;
  /** `rotate` (guardado del amanecer): el actual pasa a ser la copia del día anterior. */
  write(buf: ArrayBuffer, rotate: boolean): Promise<void>;
};

/** Lo mínimo de un sistema de archivos (Capacitor Filesystem); datos en base64. */
export type FsPort = {
  /** null si no existe. */
  read(path: string): Promise<string | null>;
  write(path: string, base64: string): Promise<void>;
  /** Sin error si no existe. */
  remove(path: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
};

export const SAVE_PATHS = { current: 'save.bin', backup: 'save.prev.bin', temp: 'save.tmp' } as const;

export function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const CHUNK = 0x8000; // String.fromCharCode con muchos argumentos desborda la pila
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}

export function fromBase64(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/**
 * Escritura atómica por renombrado: primero el temporal completo, luego se mueve.
 * Si la app muere a mitad, al leer queda el actual, o el temporal si el actual ya se había quitado.
 */
export function createFsSaveStore(fs: FsPort): SaveStore {
  const P = SAVE_PATHS;
  let queue: Promise<void> = Promise.resolve(); // una escritura detrás de otra
  const read = async (path: string): Promise<ArrayBuffer | null> => {
    const b64 = await fs.read(path);
    return b64 === null ? null : fromBase64(b64);
  };
  return {
    async read() {
      const current = (await read(P.current)) ?? (await read(P.temp));
      return { current, backup: await read(P.backup) };
    },
    write(buf, rotate) {
      const job = queue.then(async () => {
        await fs.write(P.temp, toBase64(buf));
        if (rotate && (await fs.read(P.current)) !== null) {
          await fs.remove(P.backup);
          await fs.rename(P.current, P.backup);
        }
        await fs.remove(P.current);
        await fs.rename(P.temp, P.current);
      });
      queue = job.catch(() => {});
      return job;
    },
  };
}

/** Para tests y como último recurso si no hay almacenamiento persistente. */
export function createMemoryFs(): FsPort & { files: Map<string, string> } {
  const files = new Map<string, string>();
  return {
    files,
    read: (p) => Promise.resolve(files.get(p) ?? null),
    write: (p, d) => {
      files.set(p, d);
      return Promise.resolve();
    },
    remove: (p) => {
      files.delete(p);
      return Promise.resolve();
    },
    rename: (from, to) => {
      const d = files.get(from);
      if (d === undefined) return Promise.reject(new Error(`no existe ${from}`));
      files.delete(from);
      files.set(to, d);
      return Promise.resolve();
    },
  };
}
