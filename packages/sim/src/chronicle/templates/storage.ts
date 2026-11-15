// Crónica de los almacenes. Actores con índices en los ids ordenados de content.items y content.stores.
import type { Content } from '@barbecho/content';
import { STORAGE_REJECT } from '../../systems/storage-commands';
import { STORAGE_EVENTS } from '../../systems/storage-ops';
import { storageTables } from '../../systems/storage-tables';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const itemName = (c: Content, order: number | undefined): ChronicleParam => ({
  key: `item.${storageTables(c).itemOrder[order ?? -1] ?? 'unknown'}.name`,
});
const storeName = (c: Content, order: number | undefined): ChronicleParam => ({
  key: `store.${storageTables(c).storeOrder[order ?? -1] ?? 'unknown'}.name`,
});
const kebab = (k: string): string => k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(STORAGE_REJECT).map(([k, v]) => [v, kebab(k)]),
);

export const STORAGE_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [STORAGE_EVENTS.stored]: (e, c) => ({
    key: 'chronicle.item.stored',
    params: { item: itemName(c, e.actors[0]), count: e.actors[1] ?? 0, store: storeName(c, e.actors[2]) },
  }),
  [STORAGE_EVENTS.dropped]: (e, c) => ({
    key: 'chronicle.item.dropped',
    params: { item: itemName(c, e.actors[0]), count: e.actors[1] ?? 0 },
  }),
  [STORAGE_EVENTS.moved]: (e, c) => ({
    key: 'chronicle.item.moved',
    params: {
      item: itemName(c, e.actors[0]),
      count: e.actors[1] ?? 0,
      from: storeName(c, e.actors[2]),
      to: storeName(c, e.actors[3]),
    },
  }),
  [STORAGE_EVENTS.spoiled]: (e, c) => ({
    key: 'chronicle.item.spoiled',
    params: { item: itemName(c, e.actors[0]), count: e.actors[1] ?? 0, store: storeName(c, e.actors[2]) },
  }),
  [STORAGE_EVENTS.rejected]: (e) => ({
    key: `chronicle.storage.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'unknown'}`,
    params: {},
  }),
};
