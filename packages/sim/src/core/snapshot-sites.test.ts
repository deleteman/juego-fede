import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { stampWalls } from '../world/sites';
import { NO_INSIDE } from './snapshot-sites';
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

  it('dice en qué solar está el jugador cuando pisa su interior con los muros alzados', () => {
    const house = TEST_CONTENT.sites['house'];
    if (house === undefined) throw new Error('falta la casa');
    const [ix, iy] = house.interior;
    const world = worldWith({ player: { x: ix + 0.5, y: iy + 0.5 } });
    const frame = createFrame(W, H);
    const buf = new ArrayBuffer(snapshotBytes(W, H));
    writeSnapshot(world, TEST_CONTENT, buf);
    readSnapshot(buf, frame);
    expect(frame.sites.inside).toBe(NO_INSIDE); // ruina: sin muros no hay «dentro»
    world.sites.stage[0] = house.stages.length;
    stampWalls(world.sites, world.trees, TEST_CONTENT);
    writeSnapshot(world, TEST_CONTENT, buf);
    readSnapshot(buf, frame);
    expect(frame.sites.inside).toBe(0);
    world.player.y = house.origin[1] + house.size[1] + 2;
    writeSnapshot(world, TEST_CONTENT, buf);
    readSnapshot(buf, frame);
    expect(frame.sites.inside).toBe(NO_INSIDE);
  });
});
