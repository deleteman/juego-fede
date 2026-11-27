import { describe, expect, it } from 'vitest';
import { contentWithWalls, TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx, type SimContent } from '../tick';
import { createFields, emitSound, fieldScratch, REACH_UNIT, SOUND_RAYS } from '../world/fields';
import type { World } from '../world/world';
import { updateFields } from './fields';
import { loudestFrom } from './fields-query';

const EAST = 0;
const WEST = SOUND_RAYS / 2;

function setup(walls: readonly (readonly [number, number])[] = [], precip = 0): { world: World; content: SimContent } {
  const f = TEST_CONTENT.fields;
  const content = contentWithWalls(64, 64, walls, {
    fields: { ...f, smell: { ...f.smell, playerPerHour: 0 } },
  });
  const world = worldWith({ player: { x: 2, y: 2 }, weather: { precip } });
  Object.assign(world.fields, createFields(content));
  return { world, content };
}

function reachOf(world: World, ray: number): number {
  return (fieldScratch(world.fields).soundReach[ray] ?? 0) / REACH_UNIT;
}

/** Lo más fuerte que oye un zombie en (x, y) mientras el pulso vive. */
function heardAt(world: World, content: SimContent, x: number, y: number, ticks: number): number {
  const ctx = createCtx(world, content);
  const at = new Float64Array([x, y]);
  const out = new Float64Array(2);
  let best = 0;
  for (let t = 0; t < ticks; t++) {
    updateFields(world, ctx);
    best = Math.max(best, loudestFrom(world, content, at, out)[0] ?? 0);
  }
  return best;
}

describe('measureNewSounds', () => {
  it('en campo abierto el alcance es igual en todos los rumbos y menor que el radio', () => {
    const { world, content } = setup();
    emitSound(world.fields, content.fields.sound, 32.5, 32.5, 2, 1);
    updateFields(world, createCtx(world, content));
    const east = reachOf(world, EAST);
    expect(east).toBeGreaterThan(0);
    expect(east).toBeLessThan(2 * content.fields.sound.tilesPerLoudness);
    for (let r = 0; r < SOUND_RAYS; r++) expect(Math.abs(reachOf(world, r) - east)).toBeLessThanOrEqual(0.5);
  });

  it('coincide con lo que oye un zombie: dentro del alcance lo oye, un poco más allá no', () => {
    const hearing = TEST_CONTENT.zombies.errante.hearing;
    const probe = (dx: number): number => {
      const { world, content } = setup();
      emitSound(world.fields, content.fields.sound, 32.5, 32.5, 2, 1);
      updateFields(world, createCtx(world, content));
      const reach = reachOf(world, EAST);
      return heardAt(world, content, 32.5 + reach + dx, 32.5, 20);
    };
    expect(probe(-0.25)).toBeGreaterThanOrEqual(hearing);
    expect(probe(0.5)).toBeLessThan(hearing);
  });

  it('un muro acorta el alcance de su lado, y la lluvia en todos', () => {
    const wall = Array.from({ length: 9 }, (_, k) => [36, 28 + k] as const);
    const { world, content } = setup(wall);
    emitSound(world.fields, content.fields.sound, 32.5, 32.5, 2, 1);
    updateFields(world, createCtx(world, content));
    expect(reachOf(world, EAST)).toBeLessThan(reachOf(world, WEST));

    const wet = setup([], 1);
    const dry = setup([], 0);
    for (const s of [wet, dry]) {
      emitSound(s.world.fields, s.content.fields.sound, 32.5, 32.5, 2, 1);
      updateFields(s.world, createCtx(s.world, s.content));
    }
    expect(reachOf(wet.world, WEST)).toBeLessThan(reachOf(dry.world, WEST));
  });

  it('solo mide al emitirse y el alcance sigue a su pulso al borrar otro', () => {
    const { world, content } = setup();
    const ctx = createCtx(world, content);
    emitSound(world.fields, content.fields.sound, 10.5, 10.5, 0.2, 1); // débil: se apaga antes
    emitSound(world.fields, content.fields.sound, 40.5, 40.5, 3, 2);
    updateFields(world, ctx);
    const loud = (fieldScratch(world.fields).soundReach[SOUND_RAYS] ?? 0) / REACH_UNIT;
    for (let t = 0; t < 40 && world.fields.soundCount > 1; t++) updateFields(world, ctx);
    expect(world.fields.soundCount).toBe(1);
    expect(world.fields.soundCause[0]).toBe(2);
    expect(reachOf(world, EAST)).toBe(loud);
    expect(fieldScratch(world.fields).soundReach[SOUND_RAYS]).toBe(0);
  });
});
