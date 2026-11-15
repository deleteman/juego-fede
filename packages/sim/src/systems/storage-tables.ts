// Tablas derivadas del contenido para almacenes y objetos: una vez por bundle, no por tick.
import type { Content, Store } from '@barbecho/content';

export type ItemParams = {
  /** Índice en `itemOrder`: lo que llevan los eventos (que no se guardan). */
  readonly order: number;
  readonly kind: string;
  /** false = no caduca (sin shelfLife en content). */
  readonly perishable: boolean;
  readonly lnDry: number;
  readonly lnHumid: number;
};

export type StorageTables = {
  readonly items: ReadonlyMap<string, ItemParams>;
  /** Ids de objeto y de almacén ordenados: índices de los eventos. */
  readonly itemOrder: readonly string[];
  readonly storeOrder: readonly string[];
  readonly carried: string;
  readonly ground: string;
};

const cache = new WeakMap<Content, StorageTables>();

export function storageTables(content: Content): StorageTables {
  const hit = cache.get(content);
  if (hit !== undefined) return hit;
  const itemOrder = Object.keys(content.items).sort();
  const storeOrder = Object.keys(content.stores).sort();
  const items = new Map<string, ItemParams>();
  for (const [order, id] of itemOrder.entries()) {
    const it = content.items[id];
    if (it === undefined) continue;
    const life = it.shelfLife;
    items.set(id, {
      order,
      kind: it.kind,
      perishable: life !== undefined,
      lnDry: Math.log(life?.dry ?? 1),
      lnHumid: Math.log(life?.humid ?? 1),
    });
  }
  const byRole = (role: Store['role']): string => Object.values(content.stores).find((s) => s.role === role)?.id ?? '';
  const tables = { items, itemOrder, storeOrder, carried: byRole('carried'), ground: byRole('ground') };
  cache.set(content, tables);
  return tables;
}

/** Días que dura un objeto a humedad `h` (interpolación geométrica entre seco y húmedo). */
export function shelfLifeDays(item: ItemParams, h: number): number {
  return Math.exp(item.lnDry * (1 - h) + item.lnHumid * h);
}
