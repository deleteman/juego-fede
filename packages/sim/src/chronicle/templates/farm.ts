// Crónica de la granja. Los actores llevan el tile (índice) y el cultivo (índice en content.cropOrder).
import type { Content } from '@barbecho/content';
import { FARM_EVENTS, WITHER } from '../../systems/farm';
import { REJECT } from '../../systems/farm-commands';
import { PUDDLE_EVENTS } from '../../systems/puddles';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const cropName = (content: Content, order: number | undefined): ChronicleParam => ({
  key: `crop.${content.cropOrder[order ?? -1] ?? 'unknown'}.name`,
});
const tile = (content: Content, i: number | undefined): ChronicleParam =>
  `${(i ?? 0) % content.terrain.width},${Math.floor((i ?? 0) / content.terrain.width)}`;
/** Motivo → sufijo de clave en kebab-case (outOfReach → out-of-reach). */
const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(REJECT).map(([k, v]) => [v, k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)]),
);

const WITHER_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(WITHER).map(([k, v]) => [v, k]),
);

export const FARM_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [FARM_EVENTS.tilled]: (e, c) => ({
    key: e.actors[1] === 1 ? 'chronicle.soil.tilled.remains' : 'chronicle.soil.tilled',
    params: { tile: tile(c, e.actors[0]) },
  }),
  [FARM_EVENTS.planted]: (e, c) => ({
    key: 'chronicle.crop.planted',
    params: { crop: cropName(c, e.actors[1]), tile: tile(c, e.actors[0]) },
  }),
  [FARM_EVENTS.watered]: (e, c) => ({ key: 'chronicle.crop.watered', params: { tile: tile(c, e.actors[0]) } }),
  [FARM_EVENTS.ready]: (e, c) => ({ key: 'chronicle.crop.ready', params: { crop: cropName(c, e.actors[1]) } }),
  [FARM_EVENTS.harvested]: (e, c) => ({
    key: 'chronicle.crop.harvested',
    params: { crop: cropName(c, e.actors[1]), count: e.actors[2] ?? 0 },
  }),
  [FARM_EVENTS.withered]: (e, c) => ({
    key: `chronicle.crop.withered.${WITHER_KEYS[e.actors[2] ?? WITHER.drought] ?? 'drought'}`,
    params: { crop: cropName(c, e.actors[1]) },
  }),
  [PUDDLE_EVENTS.formed]: (e, c) => ({
    key: 'chronicle.puddle.formed',
    params: { count: e.actors[0] ?? 0, soil: { key: `soil.${c.soilOrder[e.actors[1] ?? 0] ?? 'meadow'}.definite` } },
  }),
  [PUDDLE_EVENTS.dried]: (e) => ({ key: 'chronicle.puddle.dried', params: { count: e.actors[0] ?? 0 } }),
  [FARM_EVENTS.rejected]: (e) => ({
    key: `chronicle.farm.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'unknown'}`,
    params: {},
  }),
};
