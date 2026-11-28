import { describe, expect, it } from 'vitest';
import { ctxFor, stockFor, TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx, tick } from '../tick';
import { updateTraps } from '../systems/traps';
import { emptyTraps } from '../world/traps';
import { NO_EVENT } from '../world/world';
import { deserialize, serialize } from './serialize';
import { readTraps, trapsBytes, writeTraps } from './serialize-traps';

describe('serialize-traps', () => {
  it('ida y vuelta conserva nodos, cables y el próximo id', () => {
    const t = emptyTraps(8, 8);
    t.count = 2;
    t.nextId = 9;
    t.kind.set([3, 7]);
    t.x.set([4, 10]);
    t.y.set([5, 11]);
    t.x2.set([4, 14]);
    t.y2.set([5, 11]);
    t.armed.set([0, 1]);
    t.out.set([1, 0]);
    t.inPrev.set([1, 2]);
    t.counter.set([3, 0]);
    t.charge.set([0, 500]);
    t.cause.set([42, NO_EVENT]);
    t.id.set([5, 8]);
    t.wireCount = 1;
    t.wireFrom[0] = 1;
    t.wireTo[0] = 0;
    t.wirePort[0] = 2;
    const view = new DataView(new ArrayBuffer(trapsBytes(t)));
    expect(writeTraps(view, 0, t)).toBe(view.byteLength);
    const { traps, next } = readTraps(view, 0, 25);
    expect(next).toBe(view.byteLength);
    expect([traps.count, traps.nextId, traps.wireCount]).toEqual([2, 9, 1]);
    expect(Array.from(traps.cause.subarray(0, 2))).toEqual([42, NO_EVENT]);
    expect(Array.from(traps.charge.subarray(0, 2))).toEqual([0, 500]);
    expect([traps.wireFrom[0], traps.wireTo[0], traps.wirePort[0]]).toEqual([1, 0, 2]);
  });

  it('un guardado con componentes carga con la capacidad de content y el mismo guardado', () => {
    const world = worldWith({ player: { x: 5.5, y: 6.5 } });
    const ctx = ctxFor(world);
    const battery = { type: 'trapPlace', component: 'battery', x: 5, y: 5, x2: 5, y2: 5 } as const;
    const not = { type: 'trapPlace', component: 'logic-not', x: 6, y: 5, x2: 6, y2: 5 } as const;
    stockFor(world, ctx, battery);
    world.commands.push(battery);
    tick(world, ctx, []);
    stockFor(world, ctx, not);
    world.commands.push(not);
    world.commands.push({ type: 'trapWire', from: 1, to: 2, port: 'power' });
    tick(world, ctx, [updateTraps]);
    expect(world.traps.count).toBe(2);
    expect(world.traps.wireCount).toBe(1);
    const before = serialize(world);
    const read = deserialize(before);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    createCtx(read.world, TEST_CONTENT);
    expect(read.world.traps.capacity).toBe(TEST_CONTENT.traps.capacity);
    expect(new Uint8Array(serialize(read.world))).toEqual(new Uint8Array(before));
  });

  it('un guardado v24 corre un puesto los tipos que el foco desplazó en componentOrder', () => {
    const t = emptyTraps(4, 1);
    t.count = 3;
    t.kind.set([9, 10, 11]); // altavoz, temporizador y cable trampa antes del foco
    const view = new DataView(new ArrayBuffer(trapsBytes(t)));
    writeTraps(view, 0, t);
    const { traps } = readTraps(view, 0, 24);
    const order = TEST_CONTENT.componentOrder;
    expect(Array.from(traps.kind.subarray(0, 3)).map((k) => order[k])).toEqual(['speaker', 'timer', 'tripwire']);
    expect(order[10]).toBe('spotlight');
  });
});
