// Crónica del combate: con qué arma se aturde, derriba o remata a qué zombie, quién se levanta, el agarrón,
// el mordisco, la herida y la exposición.
import type { Content } from '@barbecho/content';
import { COMBAT_EVENTS, COMBAT_REJECT } from '../../systems/combat';
import { EXPOSURE_EVENTS, EXPOSURE_SOURCE } from '../../systems/exposure';
import { GRAB_EVENTS } from '../../systems/grab';
import { ZKIND } from '../../world/zombies';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const kebab = (k: string): string => k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(COMBAT_REJECT).map(([k, v]) => [v, kebab(k)]),
);
const KIND_KEYS: Readonly<Record<number, string>> = Object.fromEntries(Object.entries(ZKIND).map(([k, v]) => [v, k]));

const SOURCE_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(EXPOSURE_SOURCE).map(([k, v]) => [v, k]),
);

/** Escalón de exposición → décimas (los textos dicen «N de 10»). */
const tenths = (mark: number, c: Content): number => Math.round(mark * c.body.exposure.markStep * 10);

const tileText = (tile: number, w: number): string => `${tile % w},${Math.floor(tile / w)}`;

const blow =
  (key: string): ChronicleTemplate =>
  (e, c) => {
    const tile = e.actors[2] ?? 0;
    const zombie: ChronicleParam = { key: `zombie.${KIND_KEYS[e.actors[1] ?? 0] ?? 'errante'}.indefinite` };
    const weapon: ChronicleParam = { key: `weapon.${c.weaponOrder[e.actors[0] ?? -1] ?? 'shovel'}.definite` };
    return { key, params: { zombie, weapon, tile: tileText(tile, c.terrain.width) } };
  };

export const COMBAT_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [COMBAT_EVENTS.stunned]: blow('chronicle.combat.stunned'),
  [COMBAT_EVENTS.downed]: blow('chronicle.combat.downed'),
  [COMBAT_EVENTS.killed]: blow('chronicle.combat.killed'),
  [COMBAT_EVENTS.thrown]: (e, c) => ({
    key: 'chronicle.combat.thrown',
    params: {
      weapon: { key: `weapon.${c.weaponOrder[e.actors[0] ?? -1] ?? 'slingshot'}.definite` },
      tile: tileText(e.actors[1] ?? 0, c.terrain.width),
    },
  }),
  [COMBAT_EVENTS.landed]: (e, c) => ({
    key: 'chronicle.combat.landed',
    params: { tile: tileText(e.actors[1] ?? 0, c.terrain.width) },
  }),
  [COMBAT_EVENTS.dodged]: (e, c) => ({
    key: 'chronicle.combat.dodged',
    params: { tile: tileText(e.actors[0] ?? 0, c.terrain.width) },
  }),
  [GRAB_EVENTS.grabbed]: (e) => ({
    key: 'chronicle.combat.grabbed',
    params: { zombie: { key: `zombie.${KIND_KEYS[e.actors[0] ?? 0] ?? 'errante'}.indefinite` } },
  }),
  [GRAB_EVENTS.released]: () => ({ key: 'chronicle.combat.released', params: {} }),
  [GRAB_EVENTS.bitten]: (e) => ({
    key: 'chronicle.combat.bitten',
    params: { zombie: { key: `zombie.${KIND_KEYS[e.actors[0] ?? 0] ?? 'errante'}.indefinite` } },
  }),
  [GRAB_EVENTS.wounded]: () => ({ key: 'chronicle.player.wounded', params: {} }),
  [GRAB_EVENTS.healed]: () => ({ key: 'chronicle.player.healed', params: {} }),
  [EXPOSURE_EVENTS.rose]: (e, c) => ({
    key: `chronicle.exposure.rose.${SOURCE_KEYS[e.actors[1] ?? 0] ?? 'spores'}`,
    params: { level: tenths(e.actors[0] ?? 0, c) },
  }),
  [EXPOSURE_EVENTS.fell]: (e, c) => ({
    key: 'chronicle.exposure.fell',
    params: { level: tenths(e.actors[0] ?? 0, c) },
  }),
  [COMBAT_EVENTS.rose]: (e) => ({ key: 'chronicle.combat.rose', params: { count: e.actors[0] ?? 0 } }),
  [COMBAT_EVENTS.rejected]: (e) => ({
    key: `chronicle.combat.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'no-target'}`,
    params: {},
  }),
};
