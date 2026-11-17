import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot } from './snapshot';

const { width: W, height: H } = TEST_CONTENT.terrain;

describe('snapshot-projectiles', () => {
  it('lleva arma, origen, destino y ticks de lo que está en vuelo cuando se escribe y se lee', () => {
    const world = worldWith({ player: { x: 10, y: 10 } });
    applyThrowRow(world);
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(world, TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    expect(readSnapshot(buf, frame)).toBe(true);
    const p = frame.projectiles;
    expect(p.count).toBe(1);
    expect([p.weapon[0], p.fromX[0], p.fromY[0], p.toX[0], p.toY[0], p.launch[0], p.land[0]]).toEqual([
      3, 10, 10, 14.5, 12.25, 30, 33,
    ]);
  });

  it('no lleva nada en vuelo cuando no se ha lanzado nada', () => {
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(worldWith(), TEST_CONTENT, buf);
    const frame = createFrame(W, H);
    readSnapshot(buf, frame);
    expect(frame.projectiles.count).toBe(0);
  });
});

function applyThrowRow(world: ReturnType<typeof worldWith>): void {
  const air = world.projectiles;
  air.weapon[0] = 3;
  air.fromX[0] = 10;
  air.fromY[0] = 10;
  air.toX[0] = 14.5;
  air.toY[0] = 12.25;
  air.launch[0] = 30;
  air.land[0] = 33;
  air.count = 1;
}
