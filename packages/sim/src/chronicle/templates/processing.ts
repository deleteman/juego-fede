// Crónica del procesado. Actores con índices en los ids ordenados de estaciones, recetas y objetos.
import type { Content } from '@barbecho/content';
import { PROCESS_EVENTS } from '../../systems/processing';
import { PROCESS_REJECT } from '../../systems/processing-commands';
import { processingTables } from '../../systems/processing-tables';
import { storageTables } from '../../systems/storage-tables';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const station = (c: Content, order: number | undefined): ChronicleParam => ({
  key: `station.${processingTables(c).stationOrder[order ?? -1] ?? 'unknown'}.name`,
});
const recipe = (c: Content, order: number | undefined): ChronicleParam => ({
  key: `recipe.${processingTables(c).recipeOrder[order ?? -1] ?? 'unknown'}.name`,
});
const item = (c: Content, order: number | undefined): ChronicleParam => ({
  key: `item.${storageTables(c).itemOrder[order ?? -1] ?? 'unknown'}.name`,
});
const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(PROCESS_REJECT).map(([k, v]) => [v, k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)]),
);

export const PROCESSING_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [PROCESS_EVENTS.started]: (e, c) => ({
    key: 'chronicle.process.started',
    params: { station: station(c, e.actors[0]), recipe: recipe(c, e.actors[1]) },
  }),
  [PROCESS_EVENTS.done]: (e, c) => ({
    key: 'chronicle.process.done',
    params: { station: station(c, e.actors[0]), item: item(c, e.actors[2]), count: e.actors[3] ?? 0 },
  }),
  [PROCESS_EVENTS.rejected]: (e) => ({
    key: `chronicle.process.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'unknown'}`,
    params: {},
  }),
};
