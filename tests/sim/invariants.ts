// Invariantes de la simulación larga. Uno nuevo por cada bug sistémico encontrado.
import { deserialize, hashWorld, serialize, type World } from '../../packages/sim/src/index';

/** Lo que el runner recuerda entre comprobaciones (un día a otro). */
export type InvariantState = { lastTick: number };

/** Devuelve null si se cumple, o una frase que explica la violación. */
export type Invariant = { name: string; check: (world: World, state: InvariantState) => string | null };

export const INVARIANTS: readonly Invariant[] = [
  {
    name: 'posición del jugador finita',
    check: (w) =>
      Number.isFinite(w.player.x) && Number.isFinite(w.player.y) ? null : `(${w.player.x}, ${w.player.y})`,
  },
  {
    name: 'intención de movimiento de longitud ≤ 1',
    check: (w) => {
      const len = Math.hypot(w.player.intentX, w.player.intentY);
      return len <= 1 + 1e-6 ? null : `longitud ${len}`;
    },
  },
  {
    name: 'el tick avanza siempre',
    check: (w, s) => (w.tick > s.lastTick ? null : `tick ${w.tick} tras ${s.lastTick}`),
  },
  {
    name: 'guardar y cargar conserva el hash',
    check: (w) => {
      const loaded = deserialize(serialize(w));
      if (!loaded.ok) return loaded.reason;
      return hashWorld(loaded.world) === hashWorld(w) ? null : 'hash distinto tras cargar';
    },
  },
];

/** Comprueba todos los invariantes y devuelve las violaciones (vacío = todo bien). */
export function checkInvariants(world: World, state: InvariantState): string[] {
  const failures: string[] = [];
  for (const inv of INVARIANTS) {
    const problem = inv.check(world, state);
    if (problem !== null) failures.push(`tick ${world.tick} · ${inv.name}: ${problem}`);
  }
  state.lastTick = world.tick;
  return failures;
}
