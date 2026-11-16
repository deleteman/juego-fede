// Crónica del micelio: cada nodo dice dónde brota y qué lo empujó (NODE_REASON).
import { MYCELIUM_EVENTS, NODE_REASON } from '../../systems/mycelium';
import type { ChronicleTemplate } from '../template';

const REASON_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(NODE_REASON).map(([k, v]) => [v, k]),
);

export const MYCELIUM_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [MYCELIUM_EVENTS.node]: (e, c) => {
    const i = e.actors[0] ?? 0;
    return {
      key: `chronicle.mycelium.node.${REASON_KEYS[e.actors[1] ?? 0] ?? 'moisture'}`,
      params: { tile: `${i % c.terrain.width},${Math.floor(i / c.terrain.width)}` },
    };
  },
};
