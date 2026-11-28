import { describe, expect, it } from 'vitest';
import { C, kindOf, place, power, rig, step, wire } from '../../tests/traps-rig';
import { trapRow } from '../world/traps';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot } from './snapshot';
import { TRAP_FLAG, WIRE_FLAG } from './snapshot-traps';

const { width: W, height: H } = C.terrain;

describe('snapshot-traps', () => {
  it('publica cada componente con su id, casillas, señal y carga, y los cables con la señal que llevan', () => {
    const r = rig();
    const not = place(r, 'logic-not', 5, 5);
    const pit = place(r, 'pit', 7, 5);
    const wireTrap = place(r, 'tripwire', 5, 3, 8, 3);
    const b = power(r, not, 5, 7);
    wire(r, not, pit);
    step(r);
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    const frame = createFrame(W, H);
    writeSnapshot(r.world, C, buf);
    expect(readSnapshot(buf, frame)).toBe(true);
    const v = frame.traps;
    expect(v.count).toBe(4);
    const at = (id: number): number => Array.from(v.id.subarray(0, v.count)).indexOf(id);
    expect(v.kind[at(not)]).toBe(kindOf('logic-not'));
    expect((v.flags[at(not)] ?? 0) & TRAP_FLAG.on).toBe(TRAP_FLAG.on);
    expect((v.flags[at(pit)] ?? 0) & TRAP_FLAG.armed).toBe(0); // el NO lo abrió
    expect([v.x[at(wireTrap)], v.y[at(wireTrap)], v.x2[at(wireTrap)], v.y2[at(wireTrap)]]).toEqual([5, 3, 8, 3]);
    const battery = C.components['battery'];
    if (battery?.behavior !== 'battery') throw new Error('content');
    const left = r.world.traps.charge[trapRow(r.world.traps, b)] ?? 0;
    expect(v.charge[at(b)]).toBe(Math.ceil((left * 255) / battery.charge));
    expect(v.charge[at(not)]).toBe(0);
    expect(v.wireCount).toBe(2);
    const signal = Array.from({ length: v.wireCount }, (_, k) => k).find((k) => v.wirePort[k] === 0) ?? -1;
    expect([v.wireFrom[signal], v.wireTo[signal]]).toEqual([at(not), at(pit)]);
    expect(v.wireFlags[signal]).toBe(WIRE_FLAG.on);
  });

  it('va vacío cuando no hay componentes', () => {
    const r = rig();
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    const frame = createFrame(W, H);
    writeSnapshot(r.world, C, buf);
    readSnapshot(buf, frame);
    expect([frame.traps.count, frame.traps.wireCount]).toEqual([0, 0]);
  });
});
