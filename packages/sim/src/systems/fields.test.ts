import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { FieldsConfig } from '@barbecho/content';
import { contentWithWalls, runTicks, TEST_CONTENT, wanderScript, worldWith } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type SimContent } from '../tick';
import { addLight, createFields, depositSmell, depositSpores, emitSound, fieldScratch } from '../world/fields';
import type { World } from '../world/world';
import { updateFields } from './fields';
import { updateMovement } from './movement';
import { updateWeather } from './weather';

const GOLDEN_FIELDS = 3895815256;

type FieldsOverride = { [K in keyof FieldsConfig]?: Partial<FieldsConfig[K]> };

/** Mapa llano de 32×32 tiles (8×8 celdas) sin olor del jugador, salvo que se pida. */
function contentWith(o: FieldsOverride = {}, walls: readonly (readonly [number, number])[] = []): SimContent {
  const f = TEST_CONTENT.fields;
  return contentWithWalls(32, 32, walls, {
    fields: {
      ...f,
      ...(o.cellTiles !== undefined ? { cellTiles: o.cellTiles } : {}),
      ...(o.floor !== undefined ? { floor: o.floor } : {}),
      smell: { ...f.smell, playerPerHour: 0, ...o.smell },
      spores: { ...f.spores, ...o.spores },
      sound: { ...f.sound, ...o.sound },
      light: { ...f.light, ...o.light },
    },
  });
}

function worldFor(content: SimContent, weather: Partial<World['weather']> = {}): World {
  const world = worldWith({ player: { x: 16, y: 16 }, weather });
  Object.assign(world.fields, createFields(content));
  return world;
}

function run(world: World, content: SimContent, ticks: number): void {
  const ctx = createCtx(world, content);
  for (let i = 0; i < ticks; i++) tick(world, ctx, [updateFields]);
}

const sum = (a: Float32Array): number => a.reduce((s, v) => s + v, 0);

/** Centro de masa (en celdas) de una rejilla de `w` celdas de ancho. */
function centroid(a: Float32Array, w: number): [number, number] {
  let m = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < a.length; i++) {
    const v = a[i] ?? 0;
    m += v;
    cx += v * (i % w);
    cy += v * Math.floor(i / w);
  }
  return [cx / m, cy / m];
}

const deposit = fc.record({
  x: fc.double({ min: -4, max: 36, noNaN: true }),
  y: fc.double({ min: -4, max: 36, noNaN: true }),
  amount: fc.double({ min: 0, max: 100, noNaN: true }),
  spores: fc.boolean(),
});
const weather = fc.record({ precip: fc.constantFrom(0, 1), windDir: fc.integer({ min: 0, max: 7 }) });

function seed(world: World, deposits: readonly { x: number; y: number; amount: number; spores: boolean }[]): void {
  for (const d of deposits) {
    if (d.spores) depositSpores(world.fields, d.x, d.y, d.amount);
    else depositSmell(world.fields, d.x, d.y, d.amount);
  }
}

describe('fields', () => {
  it('nunca deja valores negativos ni no finitos con cualquier viento, lluvia y depósito', () => {
    const content = contentWith({ smell: { playerPerHour: 1 } });
    fc.assert(
      fc.property(fc.array(deposit, { maxLength: 20 }), weather, fc.integer({ min: 1, max: 60 }), (ds, w, ticks) => {
        const world = worldFor(content, w);
        seed(world, ds);
        run(world, content, ticks);
        const all = [...world.fields.smell, ...world.fields.spores];
        return all.every((v) => Number.isFinite(v) && v >= 0);
      }),
      { numRuns: 60 },
    );
  });

  it('decae a cero cuando nadie emite, con cualquier viento y lluvia', () => {
    const content = contentWith();
    fc.assert(
      fc.property(fc.array(deposit, { maxLength: 20 }), weather, (ds, w) => {
        const world = worldFor(content, w);
        seed(world, ds);
        emitSound(world.fields, content.fields.sound, 3, 3, 5, 1);
        run(world, content, 1000);
        const f = world.fields;
        return sum(f.smell) === 0 && sum(f.spores) === 0 && f.soundCount === 0;
      }),
      { numRuns: 30 },
    );
  });

  it('borra el olor en pocas horas cuando llueve y lo conserva más sin lluvia', () => {
    const content = contentWith({ smell: { windCellsPerHour: 0 } });
    fc.assert(
      fc.property(fc.array(deposit, { minLength: 1, maxLength: 10 }), (ds) => {
        const smellOnly = ds.map((d) => ({ ...d, spores: false }));
        const dry = worldFor(content, { precip: 0 });
        const wet = worldFor(content, { precip: 1 });
        seed(dry, smellOnly);
        seed(wet, smellOnly);
        const hours = 6;
        run(dry, content, hours * 4);
        run(wet, content, hours * 4);
        return sum(wet.fields.smell) === 0 && sum(dry.fields.smell) >= sum(wet.fields.smell);
      }),
      { numRuns: 40 },
    );
  });

  it('no borra las esporas cuando llueve', () => {
    const content = contentWith();
    const dry = worldFor(content, { precip: 0 });
    const wet = worldFor(content, { precip: 1 });
    depositSpores(dry.fields, 16, 16, 10);
    depositSpores(wet.fields, 16, 16, 10);
    run(dry, content, 20);
    run(wet, content, 20);
    expect(sum(wet.fields.spores)).toBe(sum(dry.fields.spores));
  });

  it('arrastra el olor hacia el sur cuando sopla del norte y hacia el oeste cuando sopla del este', () => {
    const content = contentWith({ smell: { windCellsPerHour: 1 } });
    const north = worldFor(content, { windDir: 0 });
    const east = worldFor(content, { windDir: 2 });
    depositSmell(north.fields, 16, 8, 10);
    depositSmell(east.fields, 24, 16, 10);
    const [nx0, ny0] = centroid(north.fields.smell, 8);
    const [ex0, ey0] = centroid(east.fields.smell, 8);
    run(north, content, 8); // 2 horas: unas 2 celdas
    run(east, content, 8);
    const [nx, ny] = centroid(north.fields.smell, 8);
    const [ex, ey] = centroid(east.fields.smell, 8);
    expect(ny - ny0).toBeCloseTo(2, 1);
    expect(nx).toBeCloseTo(nx0, 5);
    expect(ex - ex0).toBeCloseTo(-2, 1);
    expect(ey).toBeCloseTo(ey0, 5);
  });

  it('deja el olor del jugador en su celda cada tick', () => {
    const content = contentWith({ smell: { playerPerHour: 4 } });
    const world = worldFor(content);
    run(world, content, 1);
    expect(world.fields.smell[4 * 8 + 4]).toBeGreaterThan(0);
  });

  it('apaga un sonido cuando su intensidad baja de lo audible', () => {
    const content = contentWith({ sound: { halfLifeTicks: 1, audible: 0.1 } });
    const world = worldFor(content);
    emitSound(world.fields, content.fields.sound, 3, 3, 1, 7);
    run(world, content, 3);
    expect(world.fields.soundCount).toBe(1);
    run(world, content, 1);
    expect(world.fields.soundCount).toBe(0);
  });

  it('alumbra solo de noche y no detrás de un muro', () => {
    const wall: [number, number][] = [];
    for (let y = 0; y < 32; y++) wall.push([12, y]);
    const content = contentWith({}, wall);
    const day = worldFor(content);
    day.tick = 50;
    const night = worldFor(content);
    night.tick = 95;
    for (const w of [day, night]) addLight(w.fields, 10, 10, 1, 10, 3);
    run(day, content, 1);
    run(night, content, 1);
    const lit = (w: World, cx: number, cy: number): number => fieldScratch(w.fields).light[cy * 8 + cx] ?? 0;
    expect(lit(day, 2, 2)).toBe(0);
    expect(lit(night, 2, 2)).toBeGreaterThan(0);
    expect(lit(night, 3, 2)).toBe(0); // centro en x = 14: tras el muro de x = 12
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks', () => {
    const once = (): number =>
      hashWorld(runTicks(7, 1000, { systems: [updateMovement, updateWeather, updateFields], script: wanderScript }));
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_FIELDS);
  });
});
