import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { addLight } from '../world/fields';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot } from './snapshot';
import { MAX_LIGHT_VIEWS } from './snapshot-lights';

const { width: W, height: H } = TEST_CONTENT.terrain;

describe('snapshot-lights', () => {
  it('lleva posición, radio y nivel de las fuentes de luz cuando se escribe y se lee', () => {
    const world = worldWith();
    addLight(world.fields, 12.5, 7.5, 0.8, 4, 9);
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(world, TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    expect(readSnapshot(buf, frame)).toBe(true);
    const l = frame.lights;
    expect(l.count).toBe(1);
    expect([l.x[0], l.y[0], l.radius[0]]).toEqual([12.5, 7.5, 4]);
    expect(l.level[0]).toBeCloseTo(0.8);
  });

  it('no lleva luces cuando no hay fuentes', () => {
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(worldWith(), TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    readSnapshot(buf, frame);
    expect(frame.lights.count).toBe(0);
  });

  it('se queda en MAX_LIGHT_VIEWS cuando hay más fuentes', () => {
    const world = worldWith();
    for (let i = 0; i < MAX_LIGHT_VIEWS + 4; i++) addLight(world.fields, i, 1, 0.5, 2, i + 1);
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(world, TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    readSnapshot(buf, frame);
    expect(frame.lights.count).toBe(Math.min(world.fields.lightCount, MAX_LIGHT_VIEWS));
  });
});
