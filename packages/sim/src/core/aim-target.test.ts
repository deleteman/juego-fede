import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { farmTables } from '../systems/farm-tables';
import type { World } from '../world/world';
import { aimTarget, createAimLock, type AimLock } from './aim-target';
import { CONTEXT, createContextAction, placesOf, type ContextAction } from './context-action';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot, type SnapshotFrame } from './snapshot';

const { width: W, height: H } = TEST_CONTENT.terrain;
const tree = TEST_CONTENT.terrain.tree;
const isTree = (x: number, y: number): boolean => (tree[y * W + x] ?? 0) !== 0;
const places = placesOf(TEST_CONTENT);
const farFromPlaces = (x: number, y: number): boolean => places.every((p) => Math.hypot(p.x - x, p.y - y) > 4);
const NOON = TEST_CONTENT.config.ticksPerDay / 2;

/** Un árbol aislado: sin otro árbol a dos tiles ni lugares cerca. */
const TREE = tree.findIndex((v, i) => {
  const x = i % W;
  const y = Math.floor(i / W);
  if (v === 0 || x < 3 || y < 3 || x > W - 4 || y > H - 4 || !farFromPlaces(x, y)) return false;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) if ((dx !== 0 || dy !== 0) && isTree(x + dx, y + dy)) return false;
  return true;
});
const RX = TREE % W;
const RY = Math.floor(TREE / W);

/** Un tile labrable con sus ocho vecinos labrables y sin árboles, lejos de los lugares. */
const tillable = farmTables(TEST_CONTENT).tillable;
const T = tillable.findIndex((v, i) => {
  const x = i % W;
  const y = Math.floor(i / W);
  if (v !== 1 || x < 3 || y < 3 || x > W - 4 || y > H - 4 || !farFromPlaces(x, y)) return false;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) if (tillable[(y + dy) * W + x + dx] !== 1 || isTree(x + dx, y + dy)) return false;
  return true;
});
const TX = T % W;
const TY = Math.floor(T / W);

function frameOf(world: World): SnapshotFrame {
  const buf = new ArrayBuffer(snapshotBytes(W, H));
  writeSnapshot(world, TEST_CONTENT, buf);
  const frame = createFrame(W, H);
  readSnapshot(buf, frame);
  return frame;
}

function aim(
  frame: SnapshotFrame,
  fx: number,
  fy: number,
  tool: string,
  lock: AimLock = createAimLock(),
): ContextAction {
  return aimTarget(frame, TEST_CONTENT, fx, fy, lock, createContextAction(), tool);
}

describe('aimTarget', () => {
  it('engancha el hacha a un árbol en diagonal cuando mira de lado', () => {
    expect(TREE).toBeGreaterThan(0);
    const frame = frameOf(worldWith({ tick: NOON, player: { x: RX - 0.5, y: RY + 1.5 } }));
    expect(aim(frame, 1, 0, 'axe')).toMatchObject({ kind: CONTEXT.chop, x: RX, y: RY });
  });

  it('sigue apuntando al árbol cuando el jugador se ha desviado medio tile', () => {
    for (const [x, y] of [
      [RX - 0.9, RY + 0.5],
      [RX - 0.5, RY + 0.95],
      [RX - 0.5, RY + 0.05],
    ] as const) {
      const frame = frameOf(worldWith({ tick: NOON, player: { x, y } }));
      expect(aim(frame, 1, 0, 'axe'), `${x},${y}`).toMatchObject({ kind: CONTEXT.chop, x: RX, y: RY });
    }
  });

  it('no engancha lo que queda a la espalda', () => {
    const frame = frameOf(worldWith({ tick: NOON, player: { x: RX - 0.5, y: RY + 0.5 } }));
    expect(aim(frame, -1, 0, 'axe').kind).toBe(CONTEXT.none);
  });

  it('prefiere el tile de frente a los diagonales a la misma distancia', () => {
    expect(T).toBeGreaterThan(0);
    const frame = frameOf(worldWith({ tick: NOON, player: { x: TX - 0.5, y: TY + 0.5 } }));
    expect(aim(frame, 1, 0, 'shovel')).toMatchObject({ kind: CONTEXT.till, x: TX, y: TY });
    expect(aim(frame, 1, 1, 'shovel')).toMatchObject({ kind: CONTEXT.till, x: TX, y: TY + 1 });
  });

  it('mantiene el enganche al girarse un poco y lo suelta al darse la vuelta', () => {
    const frame = frameOf(worldWith({ tick: NOON, player: { x: TX - 0.5, y: TY + 0.5 } }));
    const lock = createAimLock();
    aim(frame, 1, 0, 'shovel', lock);
    expect(aim(frame, 1, 1, 'shovel', lock)).toMatchObject({ x: TX, y: TY });
    expect(aim(frame, 0, 1, 'shovel', lock)).toMatchObject({ x: TX, y: TY });
    expect(aim(frame, -1, 0, 'shovel', lock)).toMatchObject({ kind: CONTEXT.till, x: TX - 2, y: TY });
  });

  it('suelta el enganche cuando el tile sale del alcance', () => {
    const lock = createAimLock();
    aim(frameOf(worldWith({ tick: NOON, player: { x: TX - 0.5, y: TY + 0.5 } })), 1, 0, 'shovel', lock);
    const back = frameOf(worldWith({ tick: NOON, player: { x: TX - 2.5, y: TY + 0.5 } }));
    expect(aim(back, 1, 0, 'shovel', lock)).toMatchObject({ x: TX - 2, y: TY });
  });

  it('golpea al zombie de delante antes que al más cercano de la espalda', () => {
    const world = worldWith({
      tick: NOON,
      player: { x: TX + 0.5, y: TY + 0.5 },
      zombies: [
        [TX - 0.3, TY + 0.5],
        [TX + 1.6, TY + 0.5],
      ],
    });
    const a = aim(frameOf(world), 1, 0, 'axe');
    expect(a.kind).toBe(CONTEXT.attack);
    expect(a.x).toBeCloseTo(TX + 1.6);
  });

  it('sigue al zombie enganchado aunque otro se acerque más', () => {
    const world = worldWith({ tick: NOON, player: { x: TX + 0.5, y: TY + 0.5 }, zombies: [[TX + 1.7, TY + 0.5]] });
    const lock = createAimLock();
    aim(frameOf(world), 1, 0, 'axe', lock);
    const two = worldWith({
      tick: NOON,
      player: { x: TX + 0.5, y: TY + 0.5 },
      zombies: [
        [TX + 1.6, TY + 0.8],
        [TX + 1.4, TY + 0.4],
      ],
    });
    const a = aim(frameOf(two), 1, 0, 'axe', lock);
    expect(a.y).toBeCloseTo(TY + 0.8);
  });

  it('con un zombie a su alcance a la espalda, golpea igual (como contextAction)', () => {
    const world = worldWith({ tick: NOON, player: { x: TX + 0.5, y: TY + 0.5 }, zombies: [[TX - 0.3, TY + 0.5]] });
    const a = aim(frameOf(world), 1, 0, 'axe');
    expect(a.kind).toBe(CONTEXT.attack);
    expect(a.x).toBeCloseTo(TX - 0.3);
  });
});
