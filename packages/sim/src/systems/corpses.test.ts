import { describe, expect, it } from 'vitest';
import { C, kindOf, of, place, rig, step, wire, type Rig } from '../../tests/traps-rig';
import { hashWorld } from '../core/hash';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, SYSTEMS, tick } from '../tick';
import { FUEL } from '../world/fire';
import { NO_EVENT } from '../world/world';
import { SOLID_ALL, SUB, solidAtSub, treeLayers } from '../world/trees';
import { ZKIND } from '../world/zombies';
import { CORPSE_EVENTS } from './corpses';
import { applyHit, HIT } from './damage';
import { catchTile } from './fire';
import { CLEARED_BY, limeArea } from './mycelium';
import { TRAP_EVENTS } from './traps';
import { spawnErrante } from './zombies-sense';

const GOLDEN_CORPSES_1000 = 2455519837;
const W = C.terrain.width;
const BLOCK_AT = C.corpses.blockAt;
const pit = C.components['pit'];
if (pit?.behavior !== 'pit') throw new Error('content');

/** Mata con un golpe de caída a un errante puesto en (x, y); devuelve el id del evento de la muerte. */
function killAt(r: Rig, x: number, y: number): number {
  spawnErrante(r.world.zombies, x, y);
  const id = r.ctx.emit({ type: 'test.kill', actors: [], cause: null });
  applyHit(r.world, r.ctx, r.world.zombies.agents.count - 1, HIT.killed, id);
  return id;
}

const solidAt = (r: Rig, x: number, y: number): number =>
  solidAtSub(treeLayers(r.world.trees, C), (x * SUB) | 0, (y * SUB) | 0);

describe('corpses', () => {
  it('cada muerte por golpe deja un cadáver en su casilla y recuerda la última', () => {
    const r = rig();
    killAt(r, 6.3, 7.8);
    const last = killAt(r, 6.9, 7.1);
    expect(r.world.zombies.agents.count).toBe(0);
    expect(r.world.corpses.pile[7 * W + 6]).toBe(2);
    expect(r.world.corpses.event[7 * W + 6]).toBe(last);
    expect(r.world.corpses.count).toBe(1);
    expect(solidAt(r, 6.5, 7.5)).toBe(0); // dos no chocan
  });

  it('la pila de blockAt choca y saca al jugador y a los zombies que estaban encima', () => {
    const r = rig();
    for (let k = 0; k < BLOCK_AT - 1; k++) killAt(r, 6.5, 7.5);
    spawnErrante(r.world.zombies, 6.4, 7.4);
    r.world.player.x = 6.6;
    r.world.player.y = 7.6;
    const last = killAt(r, 6.5, 7.5);
    expect(solidAt(r, 6.5, 7.5)).toBe(SOLID_ALL);
    const z = r.world.zombies.agents;
    expect([Math.floor(z.x[0] ?? 0), Math.floor(z.y[0] ?? 0)]).not.toEqual([6, 7]);
    expect([Math.floor(r.world.player.x), Math.floor(r.world.player.y)]).not.toEqual([6, 7]);
    const blocked = r.ctx.events.filter((e) => e.type === CORPSE_EVENTS.blocked);
    expect(blocked.map((e) => [e.actors, e.cause])).toEqual([[[7 * W + 6, BLOCK_AT], last]]);
  });

  it('la cal limpia la pila y la casilla deja de chocar, con la causa de quien encala', () => {
    const r = rig();
    for (let k = 0; k < BLOCK_AT; k++) killAt(r, 6.5, 7.5);
    const cause = r.ctx.emit({ type: 'test.lime', actors: [], cause: null });
    limeArea(r.world, r.ctx, 7 * W + 7, 1, cause);
    expect(r.world.corpses.pile[7 * W + 6]).toBe(0);
    expect(r.world.corpses.event[7 * W + 6]).toBe(NO_EVENT);
    expect(r.world.corpses.count).toBe(0);
    expect(solidAt(r, 6.5, 7.5)).toBe(0);
    const cleared = r.ctx.events.filter((e) => e.type === CORPSE_EVENTS.cleared);
    expect(cleared.map((e) => [e.actors, e.cause])).toEqual([[[7 * W + 6, BLOCK_AT, CLEARED_BY.lime], cause]]);
  });

  it('el fuego quema la pila de su casilla', () => {
    const r = rig();
    killAt(r, 3.5, 3.5);
    const cause = r.ctx.emit({ type: 'test.fire', actors: [], cause: null });
    catchTile(r.world, r.ctx, 3 * W + 3, FUEL.grass, cause);
    expect(r.world.corpses.pile[3 * W + 3]).toBe(0);
    const cleared = r.ctx.events.filter((e) => e.type === CORPSE_EVENTS.cleared);
    expect(cleared.map((e) => e.actors)).toEqual([[3 * W + 3, 1, CLEARED_BY.fire]]);
  });

  it('el foso se llena sin chocar y, lleno, se cruza sin caer', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    wire(r, plate, place(r, 'pit', 8, 5));
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r); // se abre el foso
    r.world.zombies.agents.count = 0;
    for (let k = 0; k < pit.capacity; k++) {
      spawnErrante(r.world.zombies, 8.5, 5.5);
      step(r);
    }
    const tile = 5 * W + 8;
    expect(r.world.corpses.pile[tile]).toBe(pit.capacity);
    expect(solidAt(r, 8.5, 5.5)).toBe(0);
    const full = of(r, CORPSE_EVENTS.pitFull);
    expect(full.map((e) => e.actors)).toEqual([[kindOf('pit'), tile]]);
    expect(full[0]?.cause).toBe(of(r, TRAP_EVENTS.hit).at(-1)?.id);
    spawnErrante(r.world.zombies, 8.5, 5.5);
    step(r, 3);
    expect(r.world.zombies.agents.count).toBe(1);
    expect(r.world.zombies.agents.kind[0]).toBe(ZKIND.errante);
    expect(of(r, TRAP_EVENTS.hit)).toHaveLength(pit.capacity);
  });

  it('guarda las pilas y al cargar rehace las que chocan', () => {
    const r = rig();
    for (let k = 0; k < BLOCK_AT; k++) killAt(r, 6.5, 7.5);
    killAt(r, 10.5, 10.5);
    const buf = serialize(r.world);
    const read = deserialize(buf);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    createCtx(read.world, C);
    expect(read.world.corpses.pile[10 * W + 10]).toBe(1);
    expect(read.world.corpses.count).toBe(2);
    expect(read.world.trees.heaped[7 * W + 6]).toBe(1);
    expect(solidAtSub(treeLayers(read.world.trees, C), 6.5 * SUB, 7.5 * SUB)).toBe(SOLID_ALL);
    expect(new Uint8Array(serialize(read.world))).toEqual(new Uint8Array(buf));
  });

  it('es determinista: placa → foso y errantes con todos los sistemas dan el mismo hash a 1.000 ticks', () => {
    const run = (): number => {
      const r = rig();
      wire(r, place(r, 'pressure-plate', 5, 5), place(r, 'pit', 8, 5));
      for (let k = 0; k < 12; k++) spawnErrante(r.world.zombies, 5.5 + (k % 4), 4.5 + ((k / 4) | 0));
      r.world.zombies.seeded = 1;
      for (let t = 0; t < 1000; t++) tick(r.world, r.ctx, SYSTEMS);
      expect(r.world.corpses.count).toBeGreaterThan(0); // el foso tumbó a alguno
      return hashWorld(r.world);
    };
    const a = run();
    expect(run()).toBe(a);
    expect(a).toBe(GOLDEN_CORPSES_1000);
  });
});
