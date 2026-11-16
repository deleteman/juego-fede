// Crónica del micelio: cada nodo dice dónde brota y qué lo empujó (NODE_REASON); la cal y el fuego, qué mataron.
import { CLEARED_BY, MYCELIUM_EVENTS, NODE_REASON } from '../../systems/mycelium';
import type { ChronicleTemplate } from '../template';

const CLEARED_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(CLEARED_BY).map(([k, v]) => [v, k]),
);
const tile = (i: number, width: number): string => `${i % width},${Math.floor(i / width)}`;

const REASON_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(NODE_REASON).map(([k, v]) => [v, k]),
);

export const MYCELIUM_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [MYCELIUM_EVENTS.node]: (e, c) => {
    const i = e.actors[0] ?? 0;
    return {
      key: `chronicle.mycelium.node.${REASON_KEYS[e.actors[1] ?? 0] ?? 'moisture'}`,
      params: { tile: tile(i, c.terrain.width) },
    };
  },
  [MYCELIUM_EVENTS.limed]: (e, c) => ({
    key: 'chronicle.mycelium.limed',
    params: { tile: tile(e.actors[0] ?? 0, c.terrain.width) },
  }),
  [MYCELIUM_EVENTS.cleared]: (e, c) => ({
    key: `chronicle.mycelium.cleared.${CLEARED_KEYS[e.actors[1] ?? 0] ?? 'lime'}`,
    params: { tile: tile(e.actors[0] ?? 0, c.terrain.width) },
  }),
};
