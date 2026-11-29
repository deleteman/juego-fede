// Invariantes de la simulación larga. Uno nuevo por cada bug sistémico encontrado.
import { CONTENT } from '../../packages/content/src/index';
import {
  calendarAt,
  COMMERCE_EVENTS,
  createCalendar,
  deserialize,
  FARM_EVENTS,
  HORDE_EVENTS,
  STORAGE_EVENTS,
  hashWorld,
  serialize,
  WEATHER_EVENTS,
  type SimEvent,
  type World,
} from '../../packages/sim/src/index';

/**
 * Techo de la esporulación media del mapa en el primer verano (tecnica.md, invariantes). Medido con el `farmer`
 * en los seeds 1–20 (máximo diario del verano): media 22,1 · σ 5,0 (depende de cuánto llueva, porque solo
 * la sombra húmeda cría hongo); el techo deja ≈3σ de margen.
 */
const SUMMER_SPORE_MEAN_MAX = 37;
const cal = createCalendar();

/** Lo que el runner recuerda entre comprobaciones (un día a otro). */
export type InvariantState = {
  lastTick: number;
  dawns: number;
  /** Foto de la granja al cerrar el día anterior, para comprobar que el crecimiento no retrocede. */
  growth: Float32Array | null;
  plantEvent: Uint32Array | null;
  crop: Uint8Array | null;
  /** Monedas al cerrar el día anterior y las que pagaron las ventas de hoy. */
  coins: number;
  soldCoins: number;
  /** Unidades de cada cosecha del día (por id de evento) y las que acabaron guardadas o en el suelo. */
  harvested: Map<number, number>;
  deposited: Map<number, number>;
  /** Días cerrados desde el inicio de la estación y hordas avisadas en ella. */
  seasonDays: number;
  seasonHordes: number;
};

export function createInvariantState(): InvariantState {
  return {
    lastTick: -1,
    dawns: 0,
    growth: null,
    plantEvent: null,
    crop: null,
    coins: 0,
    soldCoins: 0,
    harvested: new Map(),
    deposited: new Map(),
    seasonDays: 0,
    seasonHordes: 0,
  };
}

/** Llamar con los eventos de cada tick: alimenta los invariantes que cuentan eventos del día. */
export function observeEvents(events: readonly SimEvent[], state: InvariantState): void {
  for (const e of events) {
    if (e.type === WEATHER_EVENTS.dawn) state.dawns++;
    else if (e.type === HORDE_EVENTS.formed) state.seasonHordes++;
    else if (e.type === COMMERCE_EVENTS.sold) state.soldCoins += e.actors[2] ?? 0;
    else if (e.type === FARM_EVENTS.harvested) state.harvested.set(e.id, e.actors[2] ?? 0);
    else if ((e.type === STORAGE_EVENTS.stored || e.type === STORAGE_EVENTS.dropped) && e.cause !== null) {
      if (state.harvested.has(e.cause))
        state.deposited.set(e.cause, (state.deposited.get(e.cause) ?? 0) + (e.actors[1] ?? 0));
    }
  }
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
        // [1, 2) es una cosecha lista que se pasa en la planta; a 2 se pudre y deja el tile.
        if ((f.growth[i] ?? 0) >= 2) return `tile ${i}: ${f.growth[i]} ≥ 2`;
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
    name: 'monedas enteras, no negativas y solo cambian al vender',
    check: (w, s) => {
      const c = w.player.coins;
      if (!Number.isInteger(c) || c < 0) return `${c} monedas`;
      return c - s.coins === s.soldCoins ? null : `${s.coins} → ${c} con ventas por ${s.soldCoins}`;
    },
  },
  {
    name: 'la mochila no pasa de sus ranuras',
    check: (w) => {
      const st = w.storage;
      const carried = Object.values(CONTENT.stores).find((x) => x.role === 'carried');
      const slot = st.storeIds.indexOf(carried?.id ?? '') + 1;
      if (carried?.role !== 'carried') return null;
      // Ranuras ocupadas: cada objeto, una por cada stackSize unidades.
      const units = new Map<number, number>();
      for (let i = 0; i < st.count; i++) {
        if (st.store[i] === slot) units.set(st.item[i] ?? 0, (units.get(st.item[i] ?? 0) ?? 0) + (st.qty[i] ?? 0));
      }
      let used = 0;
      for (const u of units.values()) used += Math.ceil(u / carried.stackSize);
      return used <= carried.slots ? null : `${used} ranuras > ${carried.slots}`;
    },
  },
  {
    name: 'cada cosecha acaba entera en la mochila o en el suelo',
    check: (_w, s) => {
      for (const [id, qty] of s.harvested) {
        const got = s.deposited.get(id) ?? 0;
        if (got !== qty) return `cosecha ${id}: ${qty} unidades, ${got} guardadas o en el suelo`;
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
  {
    name: 'esporulación en [0, 100] y nodos dentro de su máximo',
    check: (w) => {
      const m = w.mycelium;
      if (m.nodeCount > CONTENT.mycelium.node.max) return `${m.nodeCount} nodos`;
      const i = m.spore.findIndex((v) => !(v >= 0 && v <= 100));
      return i < 0 ? null : `tile ${i}: ${m.spore[i]}`;
    },
  },
  {
    // tecnica.md: la esporulación media del mapa no supera un umbral en el primer verano.
    name: 'esporulación media contenida en el primer verano',
    check: (w) => {
      calendarAt(w.tick - 1, CONTENT.config, cal);
      if (cal.year !== 0 || cal.season !== 1) return null;
      let sum = 0;
      for (const v of w.mycelium.spore) sum += v;
      const mean = sum / w.mycelium.spore.length;
      return mean <= SUMMER_SPORE_MEAN_MAX ? null : `media ${mean.toFixed(1)} > ${SUMMER_SPORE_MEAN_MAX}`;
    },
  },
  {
    // GDD: las hordas se forman al menos una vez por estación. Se mira al cerrar el último día de cada una.
    name: 'al menos una horda por estación',
    check: (_w, s) =>
      (s.seasonDays + 1) % CONTENT.config.daysPerSeason !== 0 || s.seasonHordes > 0
        ? null
        : 'ninguna horda en toda la estación',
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
  state.coins = world.player.coins;
  state.soldCoins = 0;
  state.harvested.clear();
  state.deposited.clear();
  state.seasonDays = (state.seasonDays + 1) % CONTENT.config.daysPerSeason;
  if (state.seasonDays === 0) state.seasonHordes = 0;
  return failures;
}
