// Hecho de la 1.7: 100 días con el farmer cumplen los invariantes y la Crónica cuenta cosechas y pérdidas
// coherentes con las estaciones.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../packages/content/src/index';
import { calendarAt, createCalendar, FARM_EVENTS, hashWorld, WITHER } from '../../packages/sim/src/index';
import { simulate } from '../../packages/tools/src/simulate';
import { checkInvariants, createInvariantState, observeEvents } from './invariants';
import { playerScript } from './scripted-player';

const DAYS = 100;
const WINTER = 3;
/** Seeds que se corren enteros: las hordas dependen mucho del reparto inicial de gritones (2.7e2d). */
const SEEDS = [7, 1, 5] as const;

type Ledger = {
  planted: number[];
  harvested: number[];
  /** Pérdidas por motivo (índice = WITHER) y estación. */
  withered: number[][];
};

function run(seed: number): { hash: number; failures: string[]; ledger: Ledger } {
  const state = createInvariantState();
  const failures: string[] = [];
  const cal = createCalendar();
  const ledger: Ledger = {
    planted: [0, 0, 0, 0],
    harvested: [0, 0, 0, 0],
    withered: [0, 1, 2].map(() => [0, 0, 0, 0]),
  };
  const world = simulate({
    seed,
    days: DAYS,
    content: CONTENT,
    script: playerScript('farmer', CONTENT),
    onTick: (w, events) => {
      observeEvents(events, state);
      if (events.length === 0) return;
      const season = calendarAt(w.tick, CONTENT.config, cal).season;
      for (const e of events) {
        if (e.type === FARM_EVENTS.planted) ledger.planted[season] = (ledger.planted[season] ?? 0) + 1;
        if (e.type === FARM_EVENTS.harvested) ledger.harvested[season] = (ledger.harvested[season] ?? 0) + 1;
        const byReason = ledger.withered[e.actors[2] ?? -1];
        if (e.type === FARM_EVENTS.withered && byReason !== undefined) byReason[season] = (byReason[season] ?? 0) + 1;
      }
    },
    onDay: (w) => failures.push(...checkInvariants(w, state)),
  });
  return { hash: hashWorld(world), failures, ledger };
}

describe('simulación de 100 días', () => {
  const runs = SEEDS.map((seed) => ({ seed, ...run(seed) }));
  const first = runs[0] ?? run(7);

  it.each(runs.map((r) => [r.seed, r.failures] as const))(
    'cumple todos los invariantes cada día cuando juega el farmer con el seed %i',
    (_seed, failures) => {
      expect(failures).toEqual([]);
    },
  );

  it('da el mismo hash cuando se repite con el mismo seed', () => {
    expect(run(7).hash).toBe(first.hash);
  });

  it('cosecha en primavera, verano y otoño, y no siembra en invierno', () => {
    const { planted, harvested } = first.ledger;
    for (const season of [0, 1, 2]) expect(harvested[season]).toBeGreaterThan(0);
    expect(planted[WINTER]).toBe(0);
  });

  it('pierde cosechas por sequía, por cambio de estación y por pasarse', () => {
    const total = (reason: number): number => (first.ledger.withered[reason] ?? []).reduce((a, b) => a + b, 0);
    expect(total(WITHER.drought)).toBeGreaterThan(0);
    expect(total(WITHER.season)).toBeGreaterThan(0);
    expect(total(WITHER.overripe)).toBeGreaterThan(0);
  });
});
