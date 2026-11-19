import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type System, type TickCtx } from '../tick';
import { applyCommand, type World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { COMBAT_EVENTS, COMBAT_REJECT, updateCombat } from './combat';
import { loudestAt } from './fields-query';
import { updateProjectiles } from './projectiles';
import { updateFields } from './fields';
import { updateZombies } from './zombies';

const GOLDEN_THROW = 3835490493;
const HEARING = TEST_CONTENT.zombies.errante.hearing;
const weapon = (id: string) => TEST_CONTENT.weapons[id];

type Run = { world: World; ctx: TickCtx; events: SimEvent[] };

function setup(zombies: readonly (readonly [number, number])[]): Run {
  const world = worldWith({ player: { x: 10, y: 10 }, zombies });
  return { world, ctx: createCtx(world, TEST_CONTENT), events: [] };
}

function step(
  run: Run,
  command: Command | null = null,
  systems: readonly System[] = [updateCombat, updateProjectiles, updateFields],
): void {
  if (command !== null) applyCommand(run.world, command);
  tick(run.world, run.ctx, systems);
  run.events.push(...run.ctx.events);
}

const toss = (weapon: string, x: number, y: number): Command => ({ type: 'throw', weapon, x, y });
const of = (run: Run, type: string): SimEvent[] => run.events.filter((e) => e.type === type);

/** Lo más fuerte que se oye en (x, y) durante 10 ticks tras `command`. */
function loudestAfter(run: Run, command: Command, x: number, y: number): number {
  step(run, command);
  const out = new Float64Array(2);
  let max = 0;
  for (let i = 0; i < 10; i++) {
    max = Math.max(max, loudestAt(run.world, TEST_CONTENT, x, y, out)[0] ?? 0);
    step(run);
  }
  return max;
}

describe('combat-throw', () => {
  it('lanza el tirachinas y el petardo del kit cuando se leen sus propiedades', () => {
    expect(TEST_CONTENT.combat.kit).toContain('slingshot');
    expect(TEST_CONTENT.combat.kit).toContain('firecracker');
    expect(weapon('slingshot')).toMatchObject({ delivery: 'ranged', damage: 'light' });
    expect(weapon('firecracker')).toMatchObject({ delivery: 'thrown', damage: 'none' });
    // La piedra suena menos que cualquier golpe cuerpo a cuerpo; el petardo, más que todo.
    expect(weapon('slingshot')?.noise).toBeLessThanOrEqual(weapon('axe')?.noise ?? 0);
    expect(weapon('firecracker')?.noise).toBeGreaterThan(weapon('shovel')?.noise ?? Infinity);
  });

  it('aturde con la piedra al caer al zombie más cercano y el ruido del impacto atrae a otro', () => {
    const run = setup([
      [17.5, 10],
      [17.5, 12],
    ]);
    const systems = [updateCombat, updateProjectiles, updateFields, updateZombies];
    step(run, toss('slingshot', 17.5, 10), systems);
    for (let i = 0; i < 4; i++) step(run, null, systems);
    const t = run.world.zombies.agents;
    const thrown = of(run, COMBAT_EVENTS.thrown)[0];
    const landed = of(run, COMBAT_EVENTS.landed)[0];
    expect(landed?.cause).toBe(thrown?.id);
    expect(of(run, COMBAT_EVENTS.stunned)[0]?.cause).toBe(landed?.id);
    expect(t.state[0]).toBe(ZSTATE.stunned);
    expect(t.state[1]).toBe(ZSTATE.investigate);
    expect(t.memX[1]).toBeCloseTo(17.5);
    expect(t.memY[1]).toBeCloseTo(10);
  });

  it('no remata con la piedra cuando el zombie está derribado', () => {
    const run = setup([[17.5, 10]]);
    run.world.zombies.agents.state[0] = ZSTATE.down;
    run.world.zombies.agents.hold[0] = 1000;
    step(run, toss('slingshot', 17.5, 10));
    for (let i = 0; i < 4; i++) step(run);
    expect(of(run, COMBAT_EVENTS.landed)).toHaveLength(1);
    expect(run.world.zombies.agents.count).toBe(1);
    expect(run.world.zombies.agents.state[0]).toBe(ZSTATE.down);
    expect(of(run, COMBAT_EVENTS.stunned)).toHaveLength(0);
    expect(of(run, COMBAT_EVENTS.thrown)).toHaveLength(1);
  });

  it('cae como mucho al alcance del arma cuando se apunta más lejos', () => {
    const run = setup([]);
    step(run, toss('slingshot', 40, 10));
    const reach = weapon('slingshot')?.reachTiles ?? 0;
    const width = TEST_CONTENT.terrain.width;
    expect(of(run, COMBAT_EVENTS.thrown)[0]?.actors[1]).toBe(10 * width + Math.floor(10 + reach));
  });

  it('remata en silencio con el hacha y el petardo se oye a diez tiles', () => {
    const axe = setup([[11, 10]]);
    step(axe, { type: 'attack', weapon: 'axe', x: 11, y: 10 });
    while (axe.world.tick < axe.world.player.readyTick) step(axe);
    expect(loudestAfter(axe, { type: 'attack', weapon: 'axe', x: 11, y: 10 }, 21, 10)).toBeLessThan(HEARING);
    expect(of(axe, COMBAT_EVENTS.killed)).toHaveLength(1);

    const cracker = setup([]);
    expect(loudestAfter(cracker, toss('firecracker', 11, 10), 21, 10)).toBeGreaterThanOrEqual(HEARING);
  });

  it('desvía hacia el petardo a un zombie lejano y la causa es la caída del lanzamiento', () => {
    const run = setup([[25, 10]]);
    const systems = [updateCombat, updateProjectiles, updateFields, updateZombies];
    step(run, toss('firecracker', 18, 10), systems);
    for (let i = 0; i < 10; i++) step(run, null, systems);
    const t = run.world.zombies.agents;
    expect(t.state[0]).toBe(ZSTATE.investigate);
    expect(t.memX[0]).toBeCloseTo(18);
    const landed = of(run, COMBAT_EVENTS.landed)[0];
    expect(landed?.cause).toBe(of(run, COMBAT_EVENTS.thrown)[0]?.id);
    expect((t.memC[0] ?? 0) - 1).toBe(landed?.id);
  });

  it('rechaza el lanzamiento cuando el arma, el aliento, el brazo o el aire lleno no acompañan', () => {
    const cases: [string, number, (r: Run) => void][] = [
      ['rake', COMBAT_REJECT.notInKit, () => {}],
      ['axe', COMBAT_REJECT.notThrowable, () => {}],
      ['firecracker', COMBAT_REJECT.notReady, (r) => (r.world.player.readyTick = 5)],
      ['firecracker', COMBAT_REJECT.tired, (r) => (r.world.player.stamina = 0)],
      ['slingshot', COMBAT_REJECT.notReady, (r) => (r.world.projectiles.count = r.world.projectiles.weapon.length)],
    ];
    for (const [id, reason, arrange] of cases) {
      const run = setup([]);
      arrange(run);
      step(run, toss(id, 12, 10));
      expect(of(run, COMBAT_EVENTS.rejected)[0]?.actors, id).toEqual([reason]);
      expect(of(run, COMBAT_EVENTS.thrown), id).toHaveLength(0);
    }
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks lanzando', () => {
    const once = (): number => {
      const world = worldWith({
        seed: 7,
        player: { x: 20, y: 20 },
        zombies: [
          [24, 20],
          [20, 25],
          [30, 30],
        ],
      });
      const weapons = ['slingshot', 'firecracker'];
      runTicks(world, 1000, {
        script: (t) => (t % 11 === 0 ? toss(weapons[(t / 11) % 2] ?? 'slingshot', 24, 20) : null),
      });
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_THROW);
  });
});
