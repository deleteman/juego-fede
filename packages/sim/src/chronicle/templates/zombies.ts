// Crónica de los zombies y de lo que el jugador hace para moverlos. Una línea por grupo y tick, no por zombie.
import { GRITON_EVENTS } from '../../systems/griton';
import { HORDE_EVENTS } from '../../systems/horde';
import { WHISTLE_EVENTS } from '../../systems/whistle';
import { ZOMBIE_EVENTS } from '../../systems/zombies';
import type { ChronicleTemplate } from '../template';

const counted =
  (key: string): ChronicleTemplate =>
  (e) => ({ key, params: { count: e.actors[0] ?? 0 } });

export const ZOMBIE_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [WHISTLE_EVENTS.whistled]: () => ({ key: 'chronicle.player.whistled', params: {} }),
  [ZOMBIE_EVENTS.spawned]: counted('chronicle.zombies.spawned'),
  [ZOMBIE_EVENTS.heard]: counted('chronicle.zombies.heard'),
  [ZOMBIE_EVENTS.diverted]: counted('chronicle.zombies.diverted'),
  [ZOMBIE_EVENTS.smelled]: counted('chronicle.zombies.smelled'),
  [ZOMBIE_EVENTS.sighted]: counted('chronicle.zombies.sighted'),
  // actors[1]: 0 = la ventana del hogar; si no, 1 + tipo del foco que los atrae.
  [ZOMBIE_EVENTS.lured]: (e, c) => {
    const source = e.actors[1] ?? 0;
    if (source === 0) return { key: 'chronicle.zombies.lured', params: { count: e.actors[0] ?? 0 } };
    const w = c.terrain.width;
    const tile = e.actors[2] ?? 0;
    return {
      key: 'chronicle.zombies.lured.spotlight',
      params: {
        count: e.actors[0] ?? 0,
        component: { key: `component.${c.componentOrder[source - 1] ?? 'unknown'}.definite` },
        tile: `${tile % w},${Math.floor(tile / w)}`,
      },
    };
  },
  [ZOMBIE_EVENTS.herded]: counted('chronicle.zombies.herded'),
  [GRITON_EVENTS.screamed]: () => ({ key: 'chronicle.zombies.screamed', params: {} }),
  // Sin plural: una horda nunca es de uno (horde.minAgents ≥ 2).
  [HORDE_EVENTS.formed]: (e) => ({ key: 'chronicle.zombies.horde', params: { count: e.actors[0] ?? 0 } }),
};
