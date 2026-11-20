import { describe, expect, it } from 'vitest';
import { ctxFor, probeSystem, runTicks, TEST_CONTENT, wanderScript, worldWith } from '../tests/builders';
import { hashWorld } from './core/hash';
import { deserialize, serialize } from './core/serialize';
import { SYSTEMS, tick, type System } from './tick';
import { applyCommand, createWorld } from './world/world';

// Golden de 1.000 ticks con seed 7, SYSTEMS + probe y wanderScript. Si cambia, el commit explica por qué.
const GOLDEN_SEED7_1000 = 4285097003;
const run = { script: wanderScript };

describe('tick', () => {
  it('avanza el reloj y vacía la cola de comandos cuando corre un tick', () => {
    const world = worldWith();
    applyCommand(world, { type: 'noop' });
    tick(world, ctxFor(world));
    expect(world.tick).toBe(1);
    expect(world.commands).toHaveLength(0);
  });

  it('aplica los comandos antes que los sistemas cuando corre un tick', () => {
    const world = worldWith();
    applyCommand(world, { type: 'setMoveIntent', dx: 1, dy: 0 });
    tick(world, ctxFor(world));
    expect(world.player.x).toBeGreaterThan(0);
  });

  it('ejecuta los sistemas en el orden dado cuando corre un tick', () => {
    const order: string[] = [];
    const a: System = () => order.push('a');
    const b: System = () => order.push('b');
    const world = worldWith();
    tick(world, ctxFor(world), [a, b]);
    expect(order).toEqual(['a', 'b']);
  });

  it('deja solo los eventos del último tick cuando avanza', () => {
    const emitter: System = (_w, ctx) => void ctx.emit({ type: 'x', actors: [], cause: null });
    const world = worldWith();
    const ctx = ctxFor(world);
    tick(world, ctx, [emitter]);
    tick(world, ctx, [emitter]);
    expect(ctx.events.map((e) => [e.id, e.tick])).toEqual([[1, 1]]);
  });

  it('lanza cuando el contexto es de otro World', () => {
    expect(() => tick(createWorld(1, TEST_CONTENT), ctxFor(createWorld(1, TEST_CONTENT)))).toThrow();
  });
});

describe('determinismo', () => {
  it('da el mismo hash en dos corridas cuando el seed es 7 y pasan 1.000 ticks', () => {
    const a = hashWorld(runTicks(7, 1000, run));
    expect(hashWorld(runTicks(7, 1000, run))).toBe(a);
    expect(a).toBe(GOLDEN_SEED7_1000);
  });

  it('da el mismo hash cuando se guarda y se carga a mitad de la corrida', () => {
    const half = runTicks(7, 500, run);
    const loaded = deserialize(serialize(half));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(hashWorld(runTicks(loaded.world, 500, run))).toBe(GOLDEN_SEED7_1000);
  });

  it('da otro hash cuando cambia el seed', () => {
    expect(hashWorld(runTicks(8, 1000, run))).not.toBe(GOLDEN_SEED7_1000);
  });

  it('no cambia la secuencia de probe cuando se añade otro sistema que usa azar', () => {
    const other: System = (_w, ctx) => void ctx.rng.for('other').nextU32();
    const solo = runTicks(7, 1000).rng.get('probe');
    const mixed = runTicks(7, 1000, { systems: [...SYSTEMS, other, probeSystem] }).rng.get('probe');
    expect(mixed).toEqual(solo);
  });
});
