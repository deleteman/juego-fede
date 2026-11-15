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
export type InvariantState = {
  lastTick: number;
  dawns: number;
  /** Foto de la granja al cerrar el día anterior, para comprobar que el crecimiento no retrocede. */
  growth: Float32Array | null;
  plantEvent: Uint32Array | null;
  crop: Uint8Array | null;
};

export function createInvariantState(): InvariantState {
  return { lastTick: -1, dawns: 0, growth: null, plantEvent: null, crop: null };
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
    name: 'humedad del suelo en [0, 1]',
    check: (w) => {
      const i = w.farm.moisture.findIndex((m) => !(m >= 0 && m <= 1));
      return i < 0 ? null : `tile ${i}: ${w.farm.moisture[i]}`;
    },
  },
  {
    name: 'el crecimiento no retrocede mientras vive el mismo cultivo',
    check: (w, s) => {
      const f = w.farm;
      if (s.growth === null || s.plantEvent === null || s.crop === null || s.growth.length !== f.growth.length) {
        return null;
      }
      for (let i = 0; i < f.growth.length; i++) {
        const same = (f.crop[i] ?? 0) !== 0 && f.crop[i] === s.crop[i] && f.plantEvent[i] === s.plantEvent[i];
        if (same && (f.growth[i] ?? 0) < (s.growth[i] ?? 0)) return `tile ${i}: ${s.growth[i]} → ${f.growth[i]}`;
        if ((f.growth[i] ?? 0) > 1) return `tile ${i}: ${f.growth[i]} > 1`;
      }
      return null;
    },
  },
  {
    name: 'pilas con unidades y frescura en (0, 1]',
    check: (w) => {
      const st = w.storage;
      if (st.count > st.capacity) return `${st.count} pilas para ${st.capacity}`;
      for (let i = 0; i < st.count; i++) {
        const f = st.freshness[i] ?? 0;
        if ((st.qty[i] ?? 0) <= 0 || !(f > 0 && f <= 1)) return `pila ${i}: qty ${st.qty[i]}, frescura ${f}`;
      }
      return null;
    },
  },
  {
    name: 'un trabajo por estación como mucho',
    check: (w) => {
      const p = w.processing;
      const seen = new Set<number>();
      for (let i = 0; i < p.count; i++) {
        const station = p.station[i] ?? 0;
        if (station === 0 || seen.has(station)) return `trabajo ${i}: estación ${station} repetida o vacía`;
        seen.add(station);
      }
      return null;
    },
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
  state.growth = world.farm.growth.slice();
  state.plantEvent = world.farm.plantEvent.slice();
  state.crop = world.farm.crop.slice();
  return failures;
}
