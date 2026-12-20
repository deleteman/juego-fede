// Pool de componentes (ADR 0006): todos se crean al montar la vista; luego solo se piden y se devuelven. Un pool
// agotado devuelve null (la vista decide qué no muestra), nunca crea al vuelo.

export type Pool<T> = {
  readonly capacity: number;
  readonly active: number;
  /** Uno libre, ya mostrado, o null si están todos en uso. */
  acquire(): T | null;
  release(item: T): void;
  releaseAll(): void;
  /** Los que están en uso, en orden de petición. */
  forEachActive(fn: (item: T, i: number) => void): void;
};

export function createPool<T>(capacity: number, make: (i: number) => T, show: (item: T, on: boolean) => void): Pool<T> {
  const items: T[] = [];
  for (let i = 0; i < capacity; i++) {
    const it = make(i);
    show(it, false);
    items.push(it);
  }
  // `used[k]` = índice en `items` del k-ésimo en uso; `inUse[i]` marca los ocupados.
  const used = new Int16Array(capacity);
  const inUse = new Uint8Array(capacity);
  let n = 0;
  return {
    capacity,
    get active() {
      return n;
    },
    acquire() {
      for (let i = 0; i < capacity; i++) {
        if (inUse[i] === 1) continue;
        inUse[i] = 1;
        used[n++] = i;
        const it = items[i] as T;
        show(it, true);
        return it;
      }
      return null;
    },
    release(item) {
      const i = items.indexOf(item);
      if (i < 0 || inUse[i] === 0) return;
      inUse[i] = 0;
      show(item, false);
      let k = 0;
      for (let j = 0; j < n; j++) if (used[j] !== i) used[k++] = used[j] ?? 0;
      n = k;
    },
    releaseAll() {
      for (let j = 0; j < n; j++) {
        const i = used[j] ?? 0;
        inUse[i] = 0;
        show(items[i] as T, false);
      }
      n = 0;
    },
    forEachActive(fn) {
      for (let j = 0; j < n; j++) fn(items[used[j] ?? 0] as T, j);
    },
  };
}
