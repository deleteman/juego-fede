import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot } from './snapshot';

const { width: W, height: H } = TEST_CONTENT.terrain;

describe('snapshot-sites', () => {
  it('lleva etapa y avance de cada solar cuando se escribe y se lee', () => {
    const world = worldWith();
    world.sites.stage[0] = 2;
    world.sites.progress[0] = 5;
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(world, TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    expect(readSnapshot(buf, frame)).toBe(true);
    expect(frame.sites.count).toBe(TEST_CONTENT.siteOrder.length);
    expect([frame.sites.stage[0], frame.sites.progress[0]]).toEqual([2, 5]);
  });

  it('empieza en ruina cuando nadie ha levantado nada', () => {
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(worldWith(), TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    readSnapshot(buf, frame);
    expect([frame.sites.stage[0], frame.sites.progress[0]]).toEqual([0, 0]);
  });
});
