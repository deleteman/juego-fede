// Crónica del grafo de componentes (ADR 0005): colocar, cablear, sensores que se activan y actuadores que disparan.
import type { Content } from '@barbecho/content';
import { HIT_KEYS } from '../../systems/damage';
import { TRAP_REJECT_KEYS } from '../../systems/trap-commands';
import { TRAP_EVENTS } from '../../systems/traps';
import { WHO_PLAYER, WHO_TEST } from '../../world/traps';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const ZOMBIE_IDS = ['errante', 'griton'] as const;

const componentId = (c: Content, k: number | undefined): string => c.componentOrder[k ?? -1] ?? 'unknown';
const component = (c: Content, k: number | undefined): ChronicleParam => ({
  key: `component.${componentId(c, k)}.definite`,
});
const behavior = (c: Content, k: number | undefined): string => c.components[componentId(c, k)]?.behavior ?? 'unknown';
const tileText = (tile: number | undefined, w: number): string => `${(tile ?? 0) % w},${Math.floor((tile ?? 0) / w)}`;
const at = (c: Content, k: number | undefined, tile: number | undefined): Record<string, ChronicleParam> => ({
  component: component(c, k),
  tile: tileText(tile, c.terrain.width),
});

export const TRAP_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [TRAP_EVENTS.placed]: (e, c) => ({ key: 'chronicle.trap.placed', params: at(c, e.actors[0], e.actors[1]) }),
  [TRAP_EVENTS.removed]: (e, c) => ({ key: 'chronicle.trap.removed', params: at(c, e.actors[0], e.actors[1]) }),
  [TRAP_EVENTS.rearmed]: (e, c) => ({ key: 'chronicle.trap.rearmed', params: at(c, e.actors[0], e.actors[1]) }),
  [TRAP_EVENTS.tested]: (e, c) => ({ key: 'chronicle.trap.tested', params: at(c, e.actors[0], e.actors[1]) }),
  [TRAP_EVENTS.drained]: (e, c) => ({ key: 'chronicle.trap.drained', params: at(c, e.actors[0], e.actors[1]) }),
  [TRAP_EVENTS.wired]: (e, c) => ({
    key: 'chronicle.trap.wired',
    params: { from: component(c, e.actors[0]), to: component(c, e.actors[1]) },
  }),
  [TRAP_EVENTS.sensed]: (e, c) => {
    const b = behavior(c, e.actors[0]);
    const who = e.actors[2] ?? 0;
    if (who === WHO_TEST) return { key: 'chronicle.trap.sensed.test', params: at(c, e.actors[0], e.actors[1]) };
    if (b === 'photocell' || who !== WHO_PLAYER) {
      const zombie = ZOMBIE_IDS[who - 1] ?? 'errante';
      return {
        key: `chronicle.trap.sensed.${b}`,
        params: { ...at(c, e.actors[0], e.actors[1]), who: { key: `zombie.${zombie}.indefinite` } },
      };
    }
    return { key: `chronicle.trap.sensed.${b}.player`, params: at(c, e.actors[0], e.actors[1]) };
  },
  [TRAP_EVENTS.fired]: (e, c) => ({
    key: `chronicle.trap.fired.${behavior(c, e.actors[0])}`,
    params: at(c, e.actors[0], e.actors[1]),
  }),
  [TRAP_EVENTS.hit]: (e, c) => ({
    key: `chronicle.trap.hit.${behavior(c, e.actors[0])}.${HIT_KEYS[e.actors[3] ?? 0] ?? 'stunned'}`,
    params: {
      ...at(c, e.actors[0], e.actors[2]),
      zombie: { key: `zombie.${ZOMBIE_IDS[e.actors[1] ?? 0] ?? 'errante'}.indefinite` },
    },
  }),
  [TRAP_EVENTS.rejected]: (e) => ({
    key: `chronicle.trap.rejected.${TRAP_REJECT_KEYS[e.actors[0] ?? 0] ?? 'unknown'}`,
    params: {},
  }),
};
