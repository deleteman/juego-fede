import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { cellOf, depositSmell, depositSpores, fieldScratch } from '../world/fields';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot } from './snapshot';

const { width: W, height: H } = TEST_CONTENT.terrain;

describe('snapshot-fields', () => {
  it('lleva las rejillas de olor, esporas y luz tal cual las tiene la sim', () => {
    const world = worldWith();
    const f = world.fields;
    depositSmell(f, 5, 9, 3.5);
    depositSpores(f, 1, 1, 0.25);
    const light = fieldScratch(f).light;
    light[3] = 0.6;
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(world, TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    expect(readSnapshot(buf, frame)).toBe(true);
    const v = frame.fields;
    expect([v.cellsW, v.cellsH, v.cellTiles]).toEqual([f.cellsW, f.cellsH, f.cellTiles]);
    expect(v.smell[cellOf(f, 5, 9)]).toBeCloseTo(3.5);
    expect(v.spores[cellOf(f, 1, 1)]).toBeCloseTo(0.25);
    expect(v.light[3]).toBeCloseTo(0.6);
    light[3] = 0;
  });

  it('escribe una rejilla 0×0 cuando el mundo no tiene campos', () => {
    const world = worldWith();
    world.fields.cellsW = 0;
    world.fields.cellsH = 0;
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(world, TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    readSnapshot(buf, frame);
    expect(frame.fields.cellsW * frame.fields.cellsH).toBe(0);
  });
});
