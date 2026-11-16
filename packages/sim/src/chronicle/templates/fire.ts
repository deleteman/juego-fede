// Crónica del fuego y las herramientas: quién lo prendió, por dónde pasó de una clase de combustible a otra y qué quemó.
import { FIRE_EVENTS } from '../../systems/fire';
import { TOOL_EVENTS, TOOL_REJECT } from '../../systems/tool-commands';
import { FUEL } from '../../world/fire';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const FUEL_KEYS: Readonly<Record<number, string>> = Object.fromEntries(Object.entries(FUEL).map(([k, v]) => [v, k]));
const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(TOOL_REJECT).map(([k, v]) => [v, k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)]),
);
const fuel = (kind: number | undefined): ChronicleParam => ({ key: `fire.fuel.${FUEL_KEYS[kind ?? 0] ?? 'grass'}` });
const tile = (i: number | undefined, width: number): string => `${(i ?? 0) % width},${Math.floor((i ?? 0) / width)}`;

export const FIRE_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [FIRE_EVENTS.ignited]: (e, c) => ({
    key: 'chronicle.fire.ignited',
    params: { fuel: fuel(e.actors[1]), tile: tile(e.actors[0], c.terrain.width) },
  }),
  [FIRE_EVENTS.spread]: (e, c) => ({
    key: 'chronicle.fire.spread',
    params: { from: fuel(e.actors[2]), to: fuel(e.actors[3]), tile: tile(e.actors[1], c.terrain.width) },
  }),
  [FIRE_EVENTS.out]: (e) => ({ key: 'chronicle.fire.out', params: { count: e.actors[0] ?? 0 } }),
  [FIRE_EVENTS.cropBurned]: (e, c) => ({
    key: 'chronicle.crop.burned',
    params: {
      crop: { key: `crop.${c.cropOrder[e.actors[1] ?? -1] ?? 'unknown'}.name` },
      tile: tile(e.actors[0], c.terrain.width),
    },
  }),
  [TOOL_EVENTS.rejected]: (e) => ({
    key: `chronicle.tool.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'out-of-bounds'}`,
    params: {},
  }),
};
