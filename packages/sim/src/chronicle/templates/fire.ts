// Crónica del fuego y las herramientas: quién lo prendió, por dónde pasó de una clase de combustible a otra y qué quemó.
import { TREE_EVENTS } from '../../systems/chop';
import { FIRE_EVENTS } from '../../systems/fire';
import { BURN_EVENTS } from '../../systems/zombie-burn';
import { FARM_VERBS } from '@barbecho/content';
import { TOOL_EVENTS, TOOL_REJECT } from '../../systems/tool-commands';
import { TOOL_CODE } from '../../systems/tool-verbs';
import { FUEL } from '../../world/fire';
import { ZKIND } from '../../world/zombies';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const FUEL_KEYS: Readonly<Record<number, string>> = Object.fromEntries(Object.entries(FUEL).map(([k, v]) => [v, k]));
const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(TOOL_REJECT).map(([k, v]) => [v, k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)]),
);
const fuel = (kind: number | undefined): ChronicleParam => ({ key: `fire.fuel.${FUEL_KEYS[kind ?? 0] ?? 'grass'}` });
const kindKey = (kind: number | undefined): string => (kind === ZKIND.griton ? 'griton' : 'errante');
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
  // Un zombie en llamas sí se cuenta uno a uno: es raro y cada uno lleva el fuego a otro sitio.
  [BURN_EVENTS.ignited]: (e, c) => ({
    key: `chronicle.zombie.ignited.${kindKey(e.actors[0])}`,
    params: { tile: tile(e.actors[1], c.terrain.width) },
  }),
  [BURN_EVENTS.burned]: (e, c) => ({
    key: `chronicle.zombie.burned.${kindKey(e.actors[0])}`,
    params: { tile: tile(e.actors[1], c.terrain.width) },
  }),
  [BURN_EVENTS.doused]: (e, c) => ({
    key: `chronicle.zombie.doused.${kindKey(e.actors[0])}`,
    params: { tile: tile(e.actors[1], c.terrain.width) },
  }),
  [BURN_EVENTS.carried]: (e, c) => ({
    key: 'chronicle.fire.carried',
    params: { fuel: fuel(e.actors[1]), tile: tile(e.actors[0], c.terrain.width) },
  }),
  [FIRE_EVENTS.out]: (e) => ({ key: 'chronicle.fire.out', params: { count: e.actors[0] ?? 0 } }),
  [FIRE_EVENTS.cropBurned]: (e, c) => ({
    key: 'chronicle.crop.burned',
    params: {
      crop: { key: `crop.${c.cropOrder[e.actors[1] ?? -1] ?? 'unknown'}.name` },
      tile: tile(e.actors[0], c.terrain.width),
    },
  }),
  [TREE_EVENTS.hit]: (e, c) => ({
    key: 'chronicle.tree.hit',
    params: { count: e.actors[1] ?? 0, tile: tile(e.actors[0], c.terrain.width) },
  }),
  [TREE_EVENTS.felled]: (e, c) => ({
    key: 'chronicle.tree.felled',
    params: { count: e.actors[1] ?? 0, tile: tile(e.actors[0], c.terrain.width) },
  }),
  [TOOL_EVENTS.rejected]: (e, c) => {
    if (e.actors[0] !== TOOL_REJECT.wrongTool) {
      return { key: `chronicle.tool.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'out-of-bounds'}`, params: {} };
    }
    // «Con la pala no se cosecha»: el verbo y la herramienta en mano que no lo hace.
    const verb = FARM_VERBS[e.actors[1] ?? -1] ?? 'till';
    const code = e.actors[2] ?? TOOL_CODE.hands;
    const tool = code === TOOL_CODE.hands ? 'hands' : (c.weaponOrder[code] ?? 'hands');
    return { key: `chronicle.tool.rejected.wrong-tool.${verb}`, params: { tool: { key: `weapon.${tool}.definite` } } };
  },
};
