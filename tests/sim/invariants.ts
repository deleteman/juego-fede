// Invariantes de la simulación larga. Uno nuevo por cada bug sistémico encontrado.
import {
  deserialize,
  hashWorld,
  serialize,
  WEATHER_EVENTS,
  type SimEvent,
  type World,
} from '../../packages/sim/src/index';

/** Lo que el runner recuerda entre comprobaciones (un día a otro). */
export type InvariantState = { lastTick: number; dawns: number };

export function createInvariantState(): InvariantState {
  return { lastTick: -1, dawns: 0 };
}

/** Llamar con los eventos de cada tick: alimenta los invariantes que cuentan eventos del día. */
export function observeEvents(events: readonly SimEvent[], state: InvariantState): void {
  for (const e of events) if (e.type === WEATHER_EVENTS.dawn) state.dawns++;
}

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
    name: 'cada día emite un amanecer',
    check: (_w, s) => (s.dawns === 1 ? null : `${s.dawns} amaneceres`),
  },
  {
    name: 'precipitación y viento dentro de rango',
    check: (w) =>
      w.weather.precip <= 1 && w.weather.windDir >= 0 && w.weather.windDir < 8
        ? null
        : `precip ${w.weather.precip}, viento ${w.weather.windDir}`,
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

/** Al cerrar cada día: comprueba todos los invariantes y devuelve las violaciones (vacío = todo bien). */
export function checkInvariants(world: World, state: InvariantState): string[] {
  const failures: string[] = [];
  for (const inv of INVARIANTS) {
    const problem = inv.check(world, state);
    if (problem !== null) failures.push(`tick ${world.tick} · ${inv.name}: ${problem}`);
  }
  state.lastTick = world.tick;
  state.dawns = 0;
  return failures;
}
