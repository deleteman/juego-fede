import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { updateFields } from '../systems/fields';
import { createCtx } from '../tick';
import { emitSound, fieldScratch, SOUND_RAYS } from '../world/fields';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot } from './snapshot';

const { width: W, height: H } = TEST_CONTENT.terrain;

describe('snapshot-sounds', () => {
  it('lleva el pulso recién medido con su tick y su alcance, y lo suelta al envejecer', () => {
    const world = worldWith({ player: { x: 2.5, y: 2.5 } });
    const ctx = createCtx(world, TEST_CONTENT);
    emitSound(world.fields, TEST_CONTENT.fields.sound, 10.5, 12.5, 2, 1);
    const born = world.tick;
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    const frame = createFrame(W, H);
    // Como tick(): los sistemas y después world.tick++.
    const step = (): void => {
      updateFields(world, ctx);
      world.tick++;
    };

    writeSnapshot(world, TEST_CONTENT, buf);
    readSnapshot(buf, frame);
    expect(frame.sounds.count).toBe(0); // edad 0: aún sin medir

    step();
    writeSnapshot(world, TEST_CONTENT, buf);
    readSnapshot(buf, frame);
    expect(frame.sounds.count).toBe(1);
    expect(frame.sounds.x[0]).toBeCloseTo(10.5);
    expect(frame.sounds.y[0]).toBeCloseTo(12.5);
    expect(frame.sounds.born[0]).toBe(born);
    const reach = fieldScratch(world.fields).soundReach;
    for (let r = 0; r < SOUND_RAYS; r++) expect(frame.sounds.reach[r]).toBe(reach[r]);

    for (let t = 0; t < 3; t++) step();
    writeSnapshot(world, TEST_CONTENT, buf);
    readSnapshot(buf, frame);
    expect(frame.sounds.count).toBe(0);
  });
});
