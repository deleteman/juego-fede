// Crónica de los cadáveres (3.2b): la pila que empieza a estorbar, el foso que se llena y lo que limpian cal y fuego.
import type { Content } from '@barbecho/content';
import { CORPSE_EVENTS } from '../../systems/corpses';
import { CLEARED_BY } from '../../systems/mycelium';
import type { ChronicleTemplate } from '../template';

const CLEARED_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(CLEARED_BY).map(([k, v]) => [v, k]),
);
const tile = (i: number | undefined, c: Content): string =>
  `${(i ?? 0) % c.terrain.width},${Math.floor((i ?? 0) / c.terrain.width)}`;

export const CORPSE_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [CORPSE_EVENTS.blocked]: (e, c) => ({
    key: 'chronicle.corpse.blocked',
    params: { tile: tile(e.actors[0], c), count: e.actors[1] ?? 0 },
  }),
  [CORPSE_EVENTS.pitFull]: (e, c) => ({
    key: 'chronicle.corpse.pit-full',
    params: {
      component: { key: `component.${c.componentOrder[e.actors[0] ?? -1] ?? 'pit'}.definite` },
      tile: tile(e.actors[1], c),
    },
  }),
  [CORPSE_EVENTS.cleared]: (e, c) => ({
    key: `chronicle.corpse.cleared.${CLEARED_KEYS[e.actors[2] ?? 0] ?? 'lime'}`,
    params: { tile: tile(e.actors[0], c), count: e.actors[1] ?? 0 },
  }),
};
