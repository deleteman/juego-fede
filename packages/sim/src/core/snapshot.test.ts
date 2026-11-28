import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { putUnits } from '../systems/storage-ops';
import { createCtx } from '../tick';
import { cropSlot } from '../world/farm';
import { NO_TILE } from '../world/storage';
import {
  createFrame,
  FARM_FLAG,
  GROUND_FLAG,
  NODE_CROP,
  PLAYER_FLAG,
  readSnapshot,
  SNAP_FLAG,
  snapshotBytes,
  writeSnapshot,
} from './snapshot';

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
  it('lleva la posición, el estado y el tipo de cada zombie cuando los hay', () => {
    const world = worldWith({
      zombies: [
        [3.5, 4.25],
        [10, 20],
      ],
    });
    world.zombies.agents.state[1] = 2;
    const a = roundTrip(world).agents;
    expect(a.count).toBe(2);
    expect([a.x[0], a.y[0], a.x[1], a.y[1], a.state[0], a.state[1], a.kind[0]]).toEqual([3.5, 4.25, 10, 20, 0, 2, 0]);
  });

  it('lleva tick, posición, monedas y flags cuando se escribe y se lee', () => {
    const world = worldWith({ tick: 50, player: { x: 1.5, y: -2.25 }, weather: { precip: 1, windDir: 5 } });
    world.player.coins = 42;
    world.player.sleeping = 1;
    const f = roundTrip(world);
    expect([f.tick, f.playerX, f.playerY, f.coins, f.windDir]).toEqual([50, 1.5, -2.25, 42, 5]);
    expect(f.flags).toBe(SNAP_FLAG.sleeping | SNAP_FLAG.raining);
  });

  it('lleva agarrón, herida, esquive, resistencia, exposición y toques del jugador', () => {
    const world = worldWith({ tick: 50 });
    const p = world.player;
    expect(roundTrip(world).playerFlags).toBe(0);
    p.grabbedBy = 3;
    p.wound = 1;
    p.dodgeUntil = 51;
    p.stamina = TEST_CONTENT.combat.stamina.max / 2;
    p.exposure = 1;
    p.grabTaps = 4;
    const f = roundTrip(world);
    expect(f.playerFlags).toBe(PLAYER_FLAG.grabbed | PLAYER_FLAG.wounded | PLAYER_FLAG.dodging);
    expect([f.stamina, f.exposure, f.grabTaps]).toEqual([128, 255, 4]);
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

  it('marca con NODE_CROP el tile de un nodo de micelio', () => {
    const world = worldWith();
    world.mycelium.nodeTile[world.mycelium.nodeCount++] = 6;
    expect(roundTrip(world).farmCrop[6]).toBe(NODE_CROP);
  });

  it('marca en el byte de suelo la casilla ardiendo, la ceniza y la encalada', () => {
    const world = worldWith();
    world.fire.left[1] = 3;
    world.fire.ash[2] = 5;
    world.mycelium.lime[3] = 10;
    world.mycelium.lime[2] = 10;
    const f = roundTrip(world);
    expect(f.ground[0]).toBe(0);
    expect(f.ground[1]).toBe(GROUND_FLAG.burning);
    expect(f.ground[2]).toBe(GROUND_FLAG.ash | GROUND_FLAG.limed);
    expect(f.ground[3]).toBe(GROUND_FLAG.limed);
  });

  it('lleva la humedad de cada tile y el charco solo desde minDepth, relativo a maxDepth', () => {
    const world = worldWith();
    const { minDepth, maxDepth } = TEST_CONTENT.farm.puddle;
    world.farm.moisture[0] = 0;
    world.farm.moisture[1] = 1;
    world.farm.moisture[2] = 0.5;
    world.farm.puddle[1] = maxDepth;
    world.farm.puddle[2] = minDepth * 0.5;
    world.farm.puddle[3] = minDepth * 1.5;
    const f = roundTrip(world);
    expect([...f.moisture.subarray(0, 3)]).toEqual([0, 255, 128]);
    expect([...f.puddle.subarray(0, 4)]).toEqual([0, 255, 0, Math.round(((minDepth * 1.5) / maxDepth) * 255)]);
  });

  it('lleva los cadáveres de cada tile', () => {
    const world = worldWith();
    world.corpses.pile[2] = 3;
    world.corpses.pile[5] = 255;
    world.corpses.count = 2;
    const f = roundTrip(world);
    expect([...f.corpses.subarray(0, 6)]).toEqual([0, 0, 3, 0, 0, 255]);
  });

  it('marca los restos de un cultivo marchito sin marcar labrado', () => {
    const world = worldWith();
    world.farm.tilled[5] = 2;
    expect(roundTrip(world).farmFlags[5]).toBe(FARM_FLAG.withered);
  });

  it('marca encharcado el cultivo con humedad sobre su banda y no el que está en ella ni el listo', () => {
    const world = worldWith();
    const fm = world.farm;
    fm.crop[0] = cropSlot(fm, 'wheat');
    fm.growth[0] = 0.4;
    fm.moisture[0] = 1;
    fm.crop[1] = cropSlot(fm, 'wheat');
    fm.growth[1] = 0.4;
    fm.moisture[1] = 0.5;
    fm.crop[2] = cropSlot(fm, 'wheat');
    fm.growth[2] = 1;
    fm.moisture[2] = 1;
    const f = roundTrip(world);
    expect((f.farmFlags[0] ?? 0) & (FARM_FLAG.soggy | FARM_FLAG.thirsty)).toBe(FARM_FLAG.soggy);
    expect((f.farmFlags[1] ?? 0) & (FARM_FLAG.soggy | FARM_FLAG.thirsty)).toBe(0);
    expect((f.farmFlags[2] ?? 0) & FARM_FLAG.soggy).toBe(0);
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

  it('agrupa lo que hay en los almacenes fijos por almacén y objeto', () => {
    const world = worldWith();
    const ctx = createCtx(world, TEST_CONTENT);
    putUnits(world, ctx, 'wheat', 150, 'silo', NO_TILE, 1, 1);
    putUnits(world, ctx, 'wheat', 120, 'silo', NO_TILE, 2, 0.5);
    putUnits(world, ctx, 'wheat', 4, 'cellar', NO_TILE, 3, 1);
    putUnits(world, ctx, 'tomato', 1, 'backpack', NO_TILE, 4, 1);
    const f = roundTrip(world);
    const stores = Object.keys(TEST_CONTENT.stores).sort();
    const rows = Array.from({ length: f.storedCount }, (_, j) => [stores[(f.stStore[j] ?? 0) - 1], f.stQty[j]]);
    // El silo tiene capacidad 200: entran 150 + 50.
    expect(rows).toEqual([
      ['silo', 200],
      ['cellar', 4],
    ]);
    expect(f.backpackCount).toBe(1);
  });

  it('marca la noche desde el atardecer hasta el amanecer', () => {
    const { ticksPerDay, duskHour } = TEST_CONTENT.config;
    expect(roundTrip(worldWith({ tick: ticksPerDay / 2 })).flags & SNAP_FLAG.night).toBe(0);
    const dusk = Math.round((duskHour / 24) * ticksPerDay);
    expect(roundTrip(worldWith({ tick: dusk })).flags & SNAP_FLAG.night).toBe(SNAP_FLAG.night);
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
