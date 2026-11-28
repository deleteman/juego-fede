import { describe, expect, it } from 'vitest';
import { contentWithWalls, TEST_CONTENT, worldWith, type WorldSpec } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import { createCtx, SYSTEMS, tick, type SimContent, type TickCtx } from '../tick';
import { addLight, createFields, depositSmell, depositSpores, emitSound } from '../world/fields';
import { applyCommand, type World } from '../world/world';
import { solidAtSub, SUB, treeLayers } from '../world/trees';
import { ZKIND, ZSTATE } from '../world/zombies';
import { WHISTLE_EVENTS } from './whistle';
import { updateZombies, ZOMBIE_EVENTS } from './zombies';

// Golden de 1.000 ticks: 300 errantes del contenido real, seed 7, silbido cada 250 ticks.
const GOLDEN_ZOMBIES = 2669617741;
/** Con ticksPerDay = 100 (TEST_CONTENT), el tick 50 es mediodía y el 0 medianoche. */
const NOON = 50;
const MIDNIGHT = 0;

type Run = { world: World; ctx: TickCtx; content: SimContent };

function setup(spec: WorldSpec, walls: readonly (readonly [number, number])[] = []): Run {
  const content = contentWithWalls(64, 64, walls);
  const world = worldWith({ player: { x: 2, y: 2 }, ...spec });
  Object.assign(world.fields, createFields(content));
  return { world, ctx: createCtx(world, content), content };
}

function step(run: Run, n: number): void {
  for (let i = 0; i < n; i++) tick(run.world, run.ctx);
}

function withSpawn(count: number, minDistanceTiles: number): SimContent {
  return { ...TEST_CONTENT, zombies: { ...TEST_CONTENT.zombies, spawn: { count, minDistanceTiles, gritones: 0 } } };
}

const a = (run: Run): number => run.world.zombies.agents.state[0] ?? -1;

describe('zombies', () => {
  it('no atraviesa los muros alzados de la casa aunque el jugador esté dentro', () => {
    const house = TEST_CONTENT.sites['house'];
    if (house === undefined) throw new Error('falta la casa');
    const ring: [number, number][] = [];
    for (let x = 1; x < 9; x++) ring.push([x + 0.5, 0.5], [x + 0.5, 9.5]);
    const run = setup({ player: { x: 4.5, y: 5.5 }, zombies: ring, tick: MIDNIGHT });
    run.world.sites.stage[0] = house.stages.length;
    run.ctx = createCtx(run.world, run.content);
    const built = run.world.trees.built;
    for (let k = 0; k < 600; k++) {
      step(run, 1);
      const t = run.world.zombies.agents;
      for (let i = 0; i < t.count; i++) {
        const tile = Math.floor(t.y[i] ?? 0) * 64 + Math.floor(t.x[i] ?? 0);
        expect(built[tile], `zombie ${i} en el tick ${k}`).not.toBe(1);
      }
    }
  });

  it('no entra por la puerta cerrada de la casa en pie aunque el jugador esté dentro', () => {
    const house = TEST_CONTENT.sites['house'];
    if (house === undefined) throw new Error('falta la casa');
    const [dx, dy] = house.door;
    const front: [number, number][] = [-1, 0, 1].map((o) => [dx + o + 0.5, dy + 1.5]);
    const run = setup({ player: { x: dx + 0.5, y: dy - 1.5 }, zombies: front, tick: MIDNIGHT });
    run.world.sites.stage[0] = house.stages.length;
    run.ctx = createCtx(run.world, run.content);
    // Puede rodear la fachada (resbala por fuera), pero nunca pisa la puerta ni el interior.
    const [ix, iy, iw, ih] = house.interior;
    for (let k = 0; k < 600; k++) {
      step(run, 1);
      const t = run.world.zombies.agents;
      for (let i = 0; i < t.count; i++) {
        const x = Math.floor(t.x[i] ?? 0);
        const y = Math.floor(t.y[i] ?? 0);
        const inside = (x === dx && y === dy) || (x >= ix && y >= iy && x < ix + iw && y < iy + ih);
        expect(inside, `zombie ${i} en el tick ${k}`).toBe(false);
      }
    }
  });

  it('rodea el tronco de un árbol en pie cuando va hacia un ruido detrás de él: resbala y nunca pisa su huella', () => {
    const W = TEST_CONTENT.terrain.width;
    const C = TEST_CONTENT;
    let trunk = -1;
    for (let i = 2 * W; i < C.terrain.tree.length - 2 * W && trunk < 0; i++) {
      const s = C.structures[C.treeOrder[(C.terrain.tree[i] ?? 0) - 1] ?? ''];
      if (s?.trunk === true && (C.terrain.tree[i + W] ?? 0) === 0 && (C.terrain.tree[i - W] ?? 0) === 0) trunk = i;
    }
    const tx = trunk % W;
    const ty = Math.floor(trunk / W);
    const world = worldWith({ tick: NOON, player: { x: 2, y: 60 }, zombies: [[tx + 0.5, ty + 1.5]] });
    const run: Run = { world, ctx: createCtx(world, C), content: C };
    let closest = Infinity;
    for (let k = 0; k < 100; k++) {
      emitSound(world.fields, C.fields.sound, tx + 0.5, ty - 1.5, 2, 1);
      step(run, 1);
      const x = world.zombies.agents.x[0] ?? 0;
      const y = world.zombies.agents.y[0] ?? 0;
      expect(solidAtSub(treeLayers(world.trees, C), Math.floor(x * SUB), Math.floor(y * SUB)), `tick ${k}`).toBe(0);
      closest = Math.min(closest, Math.abs(y - (ty + 0.5)) + Math.abs(x - (tx + 0.5)));
    }
    expect(closest).toBeLessThan(1.2); // llegó a tocarlo: el ruido lo empujaba contra él
    // Y lo rodeó: está a la altura del tronco (a su lado, porque no lo pisa) o más allá, merodeando junto al ruido.
    expect(world.zombies.agents.y[0]).toBeLessThan(ty + 1);
  });

  it('agrupa 15 de 20 errantes a menos de 4 tiles del silbido cuando pasan 600 ticks', () => {
    const ring: [number, number][] = [];
    for (let k = 0; k < 20; k++) {
      const r = 10 + (k % 5) * 2; // de 10 a 18 tiles
      ring.push([32 + Math.cos(k) * r, 32 + Math.sin(k) * r]);
    }
    const run = setup({ tick: MIDNIGHT, player: { x: 32, y: 32 }, zombies: ring });
    applyCommand(run.world, { type: 'whistle' });
    step(run, 600);
    const t = run.world.zombies.agents;
    let near = 0;
    for (let i = 0; i < t.count; i++) if (Math.hypot((t.x[i] ?? 0) - 32, (t.y[i] ?? 0) - 32) < 4) near++;
    expect(near).toBeGreaterThanOrEqual(15);
  });

  it('cita el silbido como causa cuando los errantes acuden a él', () => {
    const run = setup({
      tick: MIDNIGHT,
      player: { x: 32, y: 32 },
      zombies: [
        [40, 32],
        [32, 41],
      ],
    });
    applyCommand(run.world, { type: 'whistle' });
    const seen: { type: string; id: number; cause: number | null; actors: readonly number[] }[] = [];
    for (let i = 0; i < 5; i++) {
      tick(run.world, run.ctx);
      seen.push(...run.ctx.events);
    }
    const whistle = seen.find((e) => e.type === WHISTLE_EVENTS.whistled);
    const heard = seen.filter((e) => e.type === ZOMBIE_EVENTS.heard);
    expect(heard.reduce((n, e) => n + (e.actors[0] ?? 0), 0)).toBe(2);
    expect(heard.every((e) => e.cause === whistle?.id)).toBe(true);
    // memC = id + 1 del silbido: es lo que la regla de horda agrupa.
    const t = run.world.zombies.agents;
    expect([t.memC[0], t.memC[1]]).toEqual([(whistle?.id ?? -2) + 1, (whistle?.id ?? -2) + 1]);
  });

  it('persigue al jugador cuando lo ve de día sin muros en medio', () => {
    const run = setup({ tick: NOON, player: { x: 10, y: 10 }, zombies: [[14, 10]] });
    updateZombies(run.world, run.ctx);
    expect(a(run)).toBe(ZSTATE.chase);
    expect(run.ctx.events.some((e) => e.type === ZOMBIE_EVENTS.sighted)).toBe(true);
  });

  it('no ve al jugador cuando hay un muro en la línea', () => {
    const run = setup({ tick: NOON, player: { x: 10.5, y: 10.5 }, zombies: [[14.5, 10.5]] }, [[12, 10]]);
    updateZombies(run.world, run.ctx);
    expect(a(run)).toBe(ZSTATE.drift);
  });

  it('no ve al jugador de noche a oscuras y sí cuando su celda está iluminada', () => {
    const dark = setup({ tick: MIDNIGHT, player: { x: 10, y: 10 }, zombies: [[14, 10]] });
    step(dark, 1);
    expect(a(dark)).toBe(ZSTATE.drift);
    const lit = setup({ tick: MIDNIGHT, player: { x: 10, y: 10 }, zombies: [[14, 10]] });
    addLight(lit.world.fields, 10, 10, 1, 4, 0);
    step(lit, 1);
    expect(a(lit)).toBe(ZSTATE.chase);
  });

  it('sigue el rastro hacia la celda vecina con más olor cuando su celda huele', () => {
    const run = setup({ tick: MIDNIGHT, zombies: [[30, 30]] });
    const f = run.world.fields;
    depositSmell(f, 30, 30, 1);
    depositSmell(f, 34, 30, 3);
    updateZombies(run.world, run.ctx);
    const t = run.world.zombies.agents;
    expect(a(run)).toBe(ZSTATE.investigate);
    expect(t.memX[0]).toBeGreaterThan(32);
  });

  it('rastrea el Gritón un olor débil que el Errante no nota', () => {
    const { griton, errante } = TEST_CONTENT.zombies;
    expect(griton.smell).toBeLessThan(errante.smell);
    const faint = (griton.smell + errante.smell) / 2;
    const run = setup({ tick: MIDNIGHT, zombies: [[30, 30]], gritones: [[30.5, 30.5]] });
    const f = run.world.fields;
    depositSmell(f, 30, 30, faint);
    depositSmell(f, 34, 30, faint * 1.5);
    updateZombies(run.world, run.ctx);
    const t = run.world.zombies.agents;
    for (let i = 0; i < t.count; i++) {
      const gr = t.kind[i] === ZKIND.griton;
      expect(t.state[i], gr ? 'gritón' : 'errante').toBe(gr ? ZSTATE.investigate : ZSTATE.drift);
    }
  });

  it('copia el objetivo de un vecino que investiga cuando deriva cerca de él', () => {
    const run = setup({
      tick: MIDNIGHT,
      zombies: [
        [30, 30],
        [31, 30],
      ],
    });
    const t = run.world.zombies.agents;
    t.state[1] = ZSTATE.investigate;
    t.memX[1] = 50;
    t.memY[1] = 50;
    t.memT[1] = 0;
    t.memC[1] = 6;
    updateZombies(run.world, run.ctx);
    expect(a(run)).toBe(ZSTATE.herd);
    expect([t.memX[0], t.memY[0], t.memT[0], t.memC[0]]).toEqual([50, 50, 0, 6]);
  });

  it('vuelve a derivar cuando el recuerdo caduca', () => {
    const run = setup({ tick: MIDNIGHT, zombies: [[30, 30]] });
    const t = run.world.zombies.agents;
    t.state[0] = ZSTATE.investigate;
    t.memX[0] = 60;
    t.memY[0] = 60;
    run.world.tick = run.content.zombies.errante.memoryTicks + 1;
    run.world.tick -= run.world.tick % 100; // medianoche: que no vea al jugador
    t.memT[0] = run.world.tick - run.content.zombies.errante.memoryTicks - 1;
    t.memC[0] = 6;
    updateZombies(run.world, run.ctx);
    expect(a(run)).toBe(ZSTATE.drift);
    expect(t.memC[0]).toBe(0);
  });

  it('deriva hacia la celda vecina con más esporas cuando no hay otro estímulo', () => {
    const run = setup({ tick: MIDNIGHT, zombies: [[30, 30]] });
    depositSpores(run.world.fields, 26, 30, 1);
    updateZombies(run.world, run.ctx);
    expect(run.world.zombies.agents.vx[0]).toBeLessThan(0);
  });

  it('va hacia el sonido más fuerte cuando oye dos', () => {
    const run = setup({ tick: MIDNIGHT, zombies: [[30, 30]] });
    const sound = run.content.fields.sound;
    emitSound(run.world.fields, sound, 36, 30, 1, 1);
    emitSound(run.world.fields, sound, 30, 24, 2, 2);
    step(run, 2);
    const t = run.world.zombies.agents;
    expect(a(run)).toBe(ZSTATE.investigate);
    expect([t.memX[0], t.memY[0]]).toEqual([30, 24]);
  });

  it('cuenta el desvío y no un «acude» cuando un ruido aparta a los de una horda ya avisada', () => {
    const run = setup({
      tick: MIDNIGHT,
      zombies: [
        [30, 30],
        [31, 30],
        [30, 31],
      ],
    });
    const t = run.world.zombies.agents;
    // Los dos primeros van con la horda avisada (memC 5 ≤ lastHorde); el tercero sigue un estímulo sin avisar.
    for (let i = 0; i < 3; i++) {
      t.state[i] = i === 1 ? ZSTATE.herd : ZSTATE.investigate;
      t.memX[i] = 20;
      t.memY[i] = 20;
      t.memT[i] = MIDNIGHT;
      t.memC[i] = i === 2 ? 7 : 5;
    }
    run.world.zombies.lastHorde = 5;
    emitSound(run.world.fields, run.content.fields.sound, 34, 30, 2, 9);
    const seen: { type: string; cause: number | null; actors: readonly number[] }[] = [];
    for (let i = 0; i < 2; i++) {
      tick(run.world, run.ctx);
      seen.push(...run.ctx.events);
    }
    const of = (type: string) => seen.filter((e) => e.type === type);
    expect(of(ZOMBIE_EVENTS.diverted).map((e) => [e.actors[0], e.cause])).toEqual([[2, 9]]);
    expect(of(ZOMBIE_EVENTS.heard)).toEqual([]);
    expect([t.memC[0], t.memC[1], t.memC[2]]).toEqual([10, 10, 10]);
  });

  it('siembra la población del contenido una sola vez y lejos del jugador', () => {
    const content = withSpawn(50, 10);
    const world = worldWith({ player: { x: 32, y: 32 } });
    const ctx = createCtx(world, content);
    tick(world, ctx);
    tick(world, ctx);
    const t = world.zombies.agents;
    expect(t.count).toBe(50);
    for (let i = 0; i < t.count; i++) expect(Math.hypot((t.x[i] ?? 0) - 32, (t.y[i] ?? 0) - 32)).toBeGreaterThan(9);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con 300 errantes', () => {
    const once = (): number => {
      const world = worldWith({ seed: 7, player: { x: 32, y: 32 } });
      const ctx = createCtx(world, withSpawn(300, 8));
      for (let i = 0; i < 1000; i++) {
        if (i % 250 === 0) applyCommand(world, { type: 'whistle' });
        tick(world, ctx, SYSTEMS);
      }
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_ZOMBIES);
  });
});
