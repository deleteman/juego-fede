import { describe, expect, it } from 'vitest';
import { probeSystem, runTicks, worldWith } from '../tests/builders';
import { hashWorld } from './core/hash';
import { deserialize, serialize } from './core/serialize';
import { createCtx, tick, type System } from './tick';
import { applyCommand, createWorld } from './world/world';

// Golden de 1.000 ticks con seed 7 y probeSystem. Si cambia, el commit explica por qué.
const GOLDEN_SEED7_1000 = 2526392046;

describe('tick', () => {
  it('avanza el reloj y vacía la cola de comandos cuando corre un tick', () => {
    const world = worldWith();
    applyCommand(world, { type: 'noop' });
    tick(world, createCtx(world, {}));
    expect(world.tick).toBe(1);
    expect(world.commands).toHaveLength(0);
  });

  it('ejecuta los sistemas en el orden dado cuando corre un tick', () => {
    const order: string[] = [];
    const a: System = () => order.push('a');
    const b: System = () => order.push('b');
    const world = worldWith();
    tick(world, createCtx(world, {}), [a, b]);
    expect(order).toEqual(['a', 'b']);
  });

  it('deja solo los eventos del último tick cuando avanza', () => {
    const emitter: System = (_w, ctx) => void ctx.emit({ type: 'x', actors: [], cause: null });
    const world = worldWith();
    const ctx = createCtx(world, {});
    tick(world, ctx, [emitter]);
    tick(world, ctx, [emitter]);
    expect(ctx.events.map((e) => [e.id, e.tick])).toEqual([[1, 1]]);
  });

  it('lanza cuando el contexto es de otro World', () => {
    expect(() => tick(createWorld(1), createCtx(createWorld(1), {}))).toThrow();
  });
});

describe('determinismo', () => {
  it('da el mismo hash en dos corridas cuando el seed es 7 y pasan 1.000 ticks', () => {
    const a = hashWorld(runTicks(7, 1000));
    expect(hashWorld(runTicks(7, 1000))).toBe(a);
    expect(a).toBe(GOLDEN_SEED7_1000);
  });

  it('da el mismo hash cuando se guarda y se carga a mitad de la corrida', () => {
    const half = runTicks(7, 500);
    const loaded = deserialize(serialize(half));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(hashWorld(runTicks(loaded.world, 500))).toBe(GOLDEN_SEED7_1000);
  });

  it('da otro hash cuando cambia el seed', () => {
    expect(hashWorld(runTicks(8, 1000))).not.toBe(GOLDEN_SEED7_1000);
  });

  it('no cambia la secuencia de probe cuando se añade otro sistema que usa azar', () => {
    const other: System = (_w, ctx) => void ctx.rng.for('other').nextU32();
    const solo = runTicks(7, 1000).rng.get('probe');
    const mixed = runTicks(7, 1000, [other, probeSystem]).rng.get('probe');
    expect(mixed).toEqual(solo);
  });
});
