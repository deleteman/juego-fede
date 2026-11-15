import { describe, expect, it } from 'vitest';
import { contentWithWalls, worldWith } from '../../tests/builders';
import type { SimContent } from '../tick';
import { createFields, depositSmell, emitSound } from '../world/fields';
import type { World } from '../world/world';
import { loudestAt, pulseAt, smellAt } from './fields-query';

const wall: [number, number][] = [];
for (let y = 0; y < 32; y++) wall.push([16, y]);

function setup(walls: readonly (readonly [number, number])[] = []): { world: World; content: SimContent } {
  const content = contentWithWalls(32, 32, walls);
  const world = worldWith();
  Object.assign(world.fields, createFields(content));
  return { world, content };
}

/** Emite en (10, 10) con intensidad 1 (radio 1 · tilesPerLoudness) y lo deja `age` ticks de viejo. */
function pulse(world: World, content: SimContent, age: number): void {
  emitSound(world.fields, content.fields.sound, 10, 10, 1, 42);
  world.fields.soundAge[0] = age;
}

describe('fields-query', () => {
  it('lee el olor de la celda que contiene el punto', () => {
    const { world } = setup();
    depositSmell(world.fields, 5, 5, 3);
    expect(smellAt(world.fields, 6.9, 7.9)).toBe(3);
    expect(smellAt(world.fields, 8, 5)).toBe(0);
  });

  it('no se oye cuando el frente aún no ha llegado', () => {
    const { world, content } = setup();
    pulse(world, content, 0);
    expect(pulseAt(world, content, 0, 14, 10)).toBe(0);
    world.fields.soundAge[0] = 1;
    expect(pulseAt(world, content, 0, 14, 10)).toBeGreaterThan(0);
  });

  it('se oye menos cuanto más lejos y nada fuera del radio', () => {
    const { world, content } = setup();
    pulse(world, content, 100);
    const r = content.fields.sound.tilesPerLoudness;
    expect(pulseAt(world, content, 0, 12, 10)).toBeGreaterThan(pulseAt(world, content, 0, 16, 10));
    expect(pulseAt(world, content, 0, 10 + r + 1, 10)).toBe(0);
  });

  it('atenúa por cada muro en la línea en wallLoss', () => {
    const open = setup();
    const walled = setup(wall);
    pulse(open.world, open.content, 100);
    pulse(walled.world, walled.content, 100);
    const free = pulseAt(open.world, open.content, 0, 18, 10);
    const behind = pulseAt(walled.world, walled.content, 0, 18, 10);
    expect(behind).toBeCloseTo(free * open.content.fields.sound.wallLoss, 6);
  });

  it('enmascara el sonido cuando llueve en rainMask', () => {
    const { world, content } = setup();
    pulse(world, content, 100);
    const dry = pulseAt(world, content, 0, 13, 10);
    world.weather.precip = 1;
    expect(pulseAt(world, content, 0, 13, 10)).toBeCloseTo(dry * content.fields.sound.rainMask, 6);
  });

  it('devuelve el sonido más fuerte y su fila, o −1 cuando no se oye nada', () => {
    const { world, content } = setup();
    const out = new Float64Array(2);
    expect(loudestAt(world, content, 10, 10, out)[1]).toBe(-1);
    emitSound(world.fields, content.fields.sound, 10, 10, 0.5, 1);
    emitSound(world.fields, content.fields.sound, 11, 10, 2, 2);
    world.fields.soundAge.fill(100);
    loudestAt(world, content, 12, 10, out);
    expect(out[1]).toBe(1);
    expect(world.fields.soundCause[out[1] ?? 0]).toBe(2);
  });
});
