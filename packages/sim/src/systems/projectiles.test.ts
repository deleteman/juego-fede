import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type TickCtx } from '../tick';
import { applyCommand, type World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { COMBAT_EVENTS, updateCombat } from './combat';
import { loudestAt } from './fields-query';
import { updateFields } from './fields';
import { updateProjectiles } from './projectiles';

const GOLDEN_FLIGHT = 3683435591;
const weapon = (id: string) => TEST_CONTENT.weapons[id];
const SYSTEMS = [updateCombat, updateProjectiles, updateFields];

type Run = { world: World; ctx: TickCtx; events: SimEvent[]; landedAt: number };

function setup(zombies: readonly (readonly [number, number])[] = []): Run {
  const world = worldWith({ player: { x: 10, y: 10 }, zombies });
  return { world, ctx: createCtx(world, TEST_CONTENT), events: [], landedAt: -1 };
}

function step(run: Run, command: Command | null = null): void {
  if (command !== null) applyCommand(run.world, command);
  const now = run.world.tick;
  tick(run.world, run.ctx, SYSTEMS);
  if (run.ctx.events.some((e) => e.type === COMBAT_EVENTS.landed)) run.landedAt = now;
  run.events.push(...run.ctx.events);
}

const toss = (w: string, x: number, y: number): Command => ({ type: 'throw', weapon: w, x, y });

/** Ticks desde el lanzamiento hasta la caída de `w` lanzado `tiles` a la derecha del jugador. */
function flight(w: string, tiles: number): number {
  const run = setup();
  step(run, toss(w, 10 + tiles, 10));
  for (let i = 0; i < 20 && run.landedAt < 0; i++) step(run);
  return run.landedAt;
}

describe('projectiles', () => {
  it('cae a los flightTicks del arma cuando se lanza a alcance máximo', () => {
    for (const id of ['slingshot', 'firecracker']) {
      const w = weapon(id);
      expect(flight(id, w?.reachTiles ?? 0), id).toBe(w?.flightTicks);
    }
  });

  it('cae antes, en proporción, cuando se lanza más cerca', () => {
    const cracker = weapon('firecracker');
    const reach = cracker?.reachTiles ?? 0;
    const ticks = cracker?.flightTicks ?? 0;
    expect(flight('firecracker', reach / 2)).toBe(Math.ceil(ticks / 2));
    expect(flight('slingshot', 0.1)).toBe(1); // nunca cae en el mismo tick
  });

  it('no suena nada hasta que cae y suena donde cae cuando llega', () => {
    const run = setup();
    const out = new Float64Array(2);
    step(run, toss('firecracker', 18, 10));
    const ticks = weapon('firecracker')?.flightTicks ?? 0;
    for (let i = 1; i < ticks; i++) {
      expect(loudestAt(run.world, TEST_CONTENT, 18, 10, out)[0] ?? 0, `tick ${i}`).toBe(0);
      expect(run.world.projectiles.count).toBe(1);
      step(run);
    }
    step(run);
    step(run);
    expect(run.world.projectiles.count).toBe(0);
    expect(loudestAt(run.world, TEST_CONTENT, 18, 10, out)[0] ?? 0).toBeGreaterThan(0);
  });

  it('falla la piedra cuando el zombie se aparta durante el vuelo', () => {
    const run = setup([[18, 10]]);
    step(run, toss('slingshot', 18, 10));
    const t = run.world.zombies.agents;
    t.x[0] = 18 + TEST_CONTENT.combat.aimTiles + 1; // se aparta antes de que llegue
    for (let i = 0; i < 4; i++) step(run);
    expect(run.events.filter((e) => e.type === COMBAT_EVENTS.landed)).toHaveLength(1);
    expect(run.events.filter((e) => e.type === COMBAT_EVENTS.stunned)).toHaveLength(0);
    expect(t.state[0]).not.toBe(ZSTATE.stunned);
  });

  it('acierta al zombie que llega a donde cae aunque no estuviera al lanzar', () => {
    const run = setup([[25, 25]]);
    step(run, toss('slingshot', 18, 10));
    const t = run.world.zombies.agents;
    t.x[0] = 18;
    t.y[0] = 10;
    for (let i = 0; i < 4; i++) step(run);
    expect(t.state[0]).toBe(ZSTATE.stunned);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con piedras y petardos en vuelo', () => {
    const once = (): number => {
      const world = worldWith({
        seed: 7,
        player: { x: 20, y: 20 },
        zombies: [
          [24, 20],
          [20, 25],
        ],
      });
      runTicks(world, 1000, {
        script: (t) => (t % 7 === 0 ? toss(t % 14 === 0 ? 'firecracker' : 'slingshot', 26, 21) : null),
      });
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_FLIGHT);
  });
});
