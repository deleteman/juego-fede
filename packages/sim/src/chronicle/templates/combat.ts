// Crónica del combate: con qué arma se aturde, derriba o remata a qué zombie, y quién se levanta.
import { COMBAT_EVENTS, COMBAT_REJECT } from '../../systems/combat';
import { ZKIND } from '../../world/zombies';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const kebab = (k: string): string => k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(COMBAT_REJECT).map(([k, v]) => [v, kebab(k)]),
);
const KIND_KEYS: Readonly<Record<number, string>> = Object.fromEntries(Object.entries(ZKIND).map(([k, v]) => [v, k]));

const blow =
  (key: string): ChronicleTemplate =>
  (e, c) => {
    const tile = e.actors[2] ?? 0;
    const zombie: ChronicleParam = { key: `zombie.${KIND_KEYS[e.actors[1] ?? 0] ?? 'errante'}.indefinite` };
    const weapon: ChronicleParam = { key: `weapon.${c.weaponOrder[e.actors[0] ?? -1] ?? 'shovel'}.definite` };
    const w = c.terrain.width;
    return { key, params: { zombie, weapon, tile: `${tile % w},${Math.floor(tile / w)}` } };
  };

export const COMBAT_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [COMBAT_EVENTS.stunned]: blow('chronicle.combat.stunned'),
  [COMBAT_EVENTS.downed]: blow('chronicle.combat.downed'),
  [COMBAT_EVENTS.killed]: blow('chronicle.combat.killed'),
  [COMBAT_EVENTS.rose]: (e) => ({ key: 'chronicle.combat.rose', params: { count: e.actors[0] ?? 0 } }),
  [COMBAT_EVENTS.rejected]: (e) => ({
    key: `chronicle.combat.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'no-target'}`,
    params: {},
  }),
};
