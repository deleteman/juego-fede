import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { putUnits } from '../systems/storage-ops';
import { createCtx } from '../tick';
import { cropSlot } from '../world/farm';
import { NO_TILE } from '../world/storage';
import { createFrame, FARM_FLAG, readSnapshot, SNAP_FLAG, snapshotBytes, writeSnapshot } from './snapshot';

const { width: W, height: H } = TEST_CONTENT.terrain;
const order = (id: string): number => TEST_CONTENT.cropOrder.indexOf(id) + 1;

function roundTrip(world = worldWith()): ReturnType<typeof createFrame> {
  const buf = new ArrayBuffer(snapshotBytes(W, H));
  writeSnapshot(world, TEST_CONTENT, buf);
  const frame = createFrame(W, H);
  expect(readSnapshot(buf, frame)).toBe(true);
  return frame;
}

describe('snapshot', () => {
  it('lleva tick, posición, monedas y flags cuando se escribe y se lee', () => {
    const world = worldWith({ tick: 12, player: { x: 1.5, y: -2.25 }, weather: { precip: 1, windDir: 5 } });
    world.player.coins = 42;
    world.player.sleeping = 1;
    const f = roundTrip(world);
    expect([f.tick, f.playerX, f.playerY, f.coins, f.windDir]).toEqual([12, 1.5, -2.25, 42, 5]);
    expect(f.flags).toBe(SNAP_FLAG.sleeping | SNAP_FLAG.raining);
  });

  it('lleva por tile el cultivo, su fase, si está labrado, si tiene sed y si hay una pila', () => {
    const world = worldWith();
    const fm = world.farm;
    fm.tilled[1] = 1;
    fm.tilled[2] = 1;
    fm.crop[2] = cropSlot(fm, 'tomato');
    fm.growth[2] = 0.5;
    fm.moisture[2] = 0;
    fm.crop[3] = cropSlot(fm, 'wheat');
    fm.growth[3] = 1;
    putUnits(world, createCtx(world, TEST_CONTENT), 'wheat', 2, 'ground', 4, 1, 1);
    const f = roundTrip(world);
    expect([...f.farmCrop.subarray(0, 5)]).toEqual([0, 0, order('tomato'), order('wheat'), 0]);
    expect(f.farmFlags[1]).toBe(FARM_FLAG.tilled);
    expect(f.farmFlags[2]).toBe(FARM_FLAG.tilled | 1 | FARM_FLAG.thirsty);
    expect((f.farmFlags[3] ?? 0) & FARM_FLAG.stageMask).toBe(3);
    expect((f.farmFlags[4] ?? 0) & FARM_FLAG.pile).toBe(FARM_FLAG.pile);
  });

  it('agrupa la mochila por objeto con la frescura más baja', () => {
    const world = worldWith();
    const ctx = createCtx(world, TEST_CONTENT);
    putUnits(world, ctx, 'tomato', 2, 'backpack', NO_TILE, 1, 1);
    putUnits(world, ctx, 'tomato', 3, 'backpack', NO_TILE, 2, 0.5);
    putUnits(world, ctx, 'wheat', 1, 'silo', NO_TILE, 3, 1);
    const f = roundTrip(world);
    expect(f.backpackCount).toBe(1);
    expect([f.bpQty[0], f.bpFresh[0]]).toEqual([5, 128]);
  });

  it('rechaza el buffer cuando la versión o el tamaño del mapa no coinciden', () => {
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(worldWith(), TEST_CONTENT, buf);
    expect(readSnapshot(buf, createFrame(W + 1, H))).toBe(false);
    new DataView(buf).setUint16(0, 99, true);
    expect(readSnapshot(buf, createFrame(W, H))).toBe(false);
  });

  it('lanza cuando el buffer de salida es demasiado pequeño', () => {
    expect(() => writeSnapshot(worldWith(), TEST_CONTENT, new ArrayBuffer(64))).toThrow();
  });
});
