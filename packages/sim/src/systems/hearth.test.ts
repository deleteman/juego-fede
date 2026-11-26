import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith, type WorldSpec } from '../../tests/builders';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, tick, type TickCtx } from '../tick';
import { cellOf } from '../world/fields';
import { NO_EVENT, type World } from '../world/world';
import { HEARTH_EVENTS, updateHearth } from './hearth';
import { updateFields } from './fields';

// Golden de 1.000 ticks: seed 7, jugador entrando y saliendo cada 37 ticks con hogar y campos.
const GOLDEN_HEARTH = 1235753072;
const C = TEST_CONTENT;
const HOUSE = C.sites['house'];
if (HOUSE === undefined) throw new Error('falta el solar house en content');
const [BX, BY] = HOUSE.bed;
const [WX, WY] = HOUSE.window;
const [CX, CY] = HOUSE.chimney;
/** Con ticksPerDay = 100 (TEST_CONTENT), el tick 0 es medianoche y el 50 mediodía. */
const MIDNIGHT = 0;
const NOON = 50;
const IN_BED = { x: BX + 0.5, y: BY + 0.5 };
const OUTSIDE = { x: WX + 0.5, y: WY + 3.5 };

type Run = { world: World; ctx: TickCtx; events: SimEvent[] };

function setup(spec: WorldSpec, stage = HOUSE?.stages.length ?? 0): Run {
  const world = worldWith(spec);
  world.sites.stage[0] = stage;
  return { world, ctx: createCtx(world, C), events: [] };
}

function step(run: Run, n: number, systems = [updateHearth]): void {
  for (let i = 0; i < n; i++) {
    tick(run.world, run.ctx, systems);
    run.events.push(...run.ctx.events);
  }
}

const ofType = (run: Run, type: string): SimEvent[] => run.events.filter((e) => e.type === type);
const windowLight = (w: World): number => {
  const f = w.fields;
  for (let i = 0; i < f.lightCount; i++) if (f.lightCause[i] === w.sites.hearth[0]) return i;
  return -1;
};

describe('hearth', () => {
  it('enciende la ventana una sola vez cuando es de noche y el jugador está dentro de la casa en pie', () => {
    const run = setup({ player: IN_BED, tick: MIDNIGHT });
    step(run, 5);
    const lit = ofType(run, HEARTH_EVENTS.lit);
    expect(lit).toHaveLength(1);
    expect(run.world.sites.hearth[0]).toBe(lit[0]?.id);
    const row = windowLight(run.world);
    expect(row).toBeGreaterThanOrEqual(0);
    expect(run.world.fields.lightX[row]).toBeCloseTo(WX + 0.5);
    expect(run.world.fields.lightY[row]).toBeCloseTo(WY + 0.5);
    expect(run.world.fields.lightLevel[row]).toBeCloseTo(HOUSE.hearth.light);
  });

  it('no arde cuando es de día, cuando el jugador está fuera o cuando la casa no está en pie', () => {
    const day = setup({ player: IN_BED, tick: NOON });
    const out = setup({ player: OUTSIDE, tick: MIDNIGHT });
    const walls = setup({ player: IN_BED, tick: MIDNIGHT }, HOUSE.stages.length - 1);
    for (const run of [day, out, walls]) {
      step(run, 5);
      expect(ofType(run, HEARTH_EVENTS.lit)).toHaveLength(0);
      expect(run.world.sites.hearth[0]).toBe(NO_EVENT);
      expect(run.world.fields.lightCount).toBe(0);
    }
  });

  it('sigue ardiendo al salir y se apaga con su luz cuando se consumen las brasas', () => {
    const run = setup({ player: IN_BED, tick: MIDNIGHT });
    step(run, 3);
    run.world.player.x = OUTSIDE.x;
    run.world.player.y = OUTSIDE.y;
    const embers = Math.round((HOUSE.hearth.embersHours * C.config.ticksPerDay) / 24);
    step(run, embers - 1);
    expect(ofType(run, HEARTH_EVENTS.out)).toHaveLength(0);
    expect(windowLight(run.world)).toBeGreaterThanOrEqual(0);
    step(run, 2);
    const [out] = ofType(run, HEARTH_EVENTS.out);
    expect(out?.cause).toBe(ofType(run, HEARTH_EVENTS.lit)[0]?.id);
    expect(run.world.sites.hearth[0]).toBe(NO_EVENT);
    expect(run.world.fields.lightCount).toBe(0);
  });

  it('no prende otra vez al volver si las brasas no se han consumido', () => {
    const run = setup({ player: IN_BED, tick: MIDNIGHT });
    step(run, 2);
    run.world.player.x = OUTSIDE.x;
    step(run, 2);
    run.world.player.x = IN_BED.x;
    step(run, 2);
    expect(ofType(run, HEARTH_EVENTS.lit)).toHaveLength(1);
    expect(run.world.fields.lightCount).toBe(1);
  });

  it('se apaga al amanecer aunque el jugador siga en la cama', () => {
    const run = setup({ player: IN_BED, tick: MIDNIGHT });
    step(run, NOON);
    expect(ofType(run, HEARTH_EVENTS.lit)).toHaveLength(1);
    expect(ofType(run, HEARTH_EVENTS.out)).toHaveLength(1);
    expect(run.world.fields.lightCount).toBe(0);
  });

  it('deja olor en la chimenea y el viento lo lleva a sotavento', () => {
    // Viento 6 = del oeste (WIND_DIRS: n, ne, e, se, s, sw, w…): el humo viaja hacia x creciente.
    const run = setup({ player: IN_BED, tick: MIDNIGHT, weather: { windDir: 6 } });
    step(run, 40, [updateHearth, updateFields]);
    const f = run.world.fields;
    const chimney = cellOf(f, CX + 0.5, CY + 0.5);
    expect(f.smell[chimney] ?? 0).toBeGreaterThan(0);
    const lee = f.smell[chimney + 1] ?? 0;
    const windward = cellOf(f, Math.max(0, CX - f.cellTiles) + 0.5, CY + 0.5);
    expect(lee).toBeGreaterThan(0);
    if (windward !== chimney) expect(lee).toBeGreaterThan(f.smell[windward] ?? 0);
  });

  it('conserva el hogar encendido y sus brasas al guardar y cargar', () => {
    const run = setup({ player: IN_BED, tick: MIDNIGHT });
    step(run, 3);
    const loaded = deserialize(serialize(run.world));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.world.sites.hearth[0]).toBe(run.world.sites.hearth[0]);
    expect(loaded.world.sites.hearthUntil[0]).toBe(run.world.sites.hearthUntil[0]);
    const again: Run = { world: loaded.world, ctx: createCtx(loaded.world, C), events: [] };
    again.world.player.x = OUTSIDE.x;
    again.world.player.y = OUTSIDE.y;
    step(again, Math.round((HOUSE.hearth.embersHours * C.config.ticksPerDay) / 24) + 1);
    expect(again.world.fields.lightCount).toBe(0);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks entrando y saliendo de la casa', () => {
    const once = (): number => {
      const run = setup({ player: IN_BED, tick: MIDNIGHT });
      for (let k = 0; k < 1000; k++) {
        const inside = Math.floor(k / 37) % 2 === 0;
        run.world.player.x = inside ? IN_BED.x : OUTSIDE.x;
        run.world.player.y = inside ? IN_BED.y : OUTSIDE.y;
        step(run, 1, [updateHearth, updateFields]);
      }
      return hashWorld(run.world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_HEARTH);
  });
});
