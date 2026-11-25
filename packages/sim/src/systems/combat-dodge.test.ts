import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, tick, type TickCtx } from '../tick';
import { applyCommand, type World } from '../world/world';
import { COMBAT_EVENTS, COMBAT_REJECT, updateCombat } from './combat';
import { updateMovement } from './movement';

const GOLDEN_DODGE = 1232178554;
const DODGE = TEST_CONTENT.combat.dodge;

type Run = { world: World; ctx: TickCtx; events: SimEvent[] };

function setup(): Run {
  const world = worldWith({ player: { x: 10, y: 10 } });
  return { world, ctx: createCtx(world, TEST_CONTENT), events: [] };
}

function step(run: Run, command: Command | null = null): void {
  if (command !== null) applyCommand(run.world, command);
  tick(run.world, run.ctx, [updateMovement, updateCombat]);
  run.events.push(...run.ctx.events);
}

const dodge = (dx: number, dy: number): Command => ({ type: 'dodge', dx, dy });
const of = (run: Run, type: string): SimEvent[] => run.events.filter((e) => e.type === type);

describe('combat-dodge', () => {
  it('recorre la distancia del esquive en su dirección cuando el joystick apunta a otro lado', () => {
    const run = setup();
    step(run, { type: 'setMoveIntent', dx: 0, dy: 1 });
    const y = run.world.player.y;
    step(run, dodge(3, 0)); // la dirección se normaliza
    for (let i = 1; i < DODGE.ticks; i++) step(run);
    expect(run.world.player.x).toBeCloseTo(10 + DODGE.tiles);
    expect(run.world.player.y).toBeCloseTo(y);
    step(run); // acabado el impulso, vuelve a mandar el joystick
    expect(run.world.player.x).toBeCloseTo(10 + DODGE.tiles);
    expect(run.world.player.y).toBeGreaterThan(y);
    expect(of(run, COMBAT_EVENTS.dodged)).toHaveLength(1);
  });

  it('esquiva hacia donde camina cuando la dirección es nula y queda invulnerable un rato', () => {
    const run = setup();
    run.world.player.intentY = -1;
    step(run, dodge(0, 0));
    expect(run.world.player.dodgeY).toBeLessThan(0);
    expect(run.world.player.dodgeX).toBe(0);
    expect(run.world.player.invulnUntil).toBe(DODGE.invulnTicks);
    expect(run.world.player.stamina).toBeLessThan(TEST_CONTENT.combat.stamina.max);
  });

  it('rechaza el esquive cuando falta dirección, aliento o ha pasado poco desde el anterior', () => {
    const cases: [Command, number, (r: Run) => void][] = [
      [dodge(0, 0), COMBAT_REJECT.noDirection, () => {}],
      [dodge(1, 0), COMBAT_REJECT.tired, (r) => (r.world.player.stamina = 0)],
      [dodge(1, 0), COMBAT_REJECT.notReady, (r) => (r.world.player.dodgeUntil = 1)],
    ];
    for (const [command, reason, arrange] of cases) {
      const run = setup();
      arrange(run);
      step(run, command);
      expect(of(run, COMBAT_EVENTS.rejected)[0]?.actors).toEqual([reason]);
      expect(run.world.player.x).toBe(10);
    }
  });

  it('vuelve a esquivar cuando acaba el cooldown', () => {
    const run = setup();
    step(run, dodge(1, 0));
    while (run.world.tick < DODGE.ticks + DODGE.cooldownTicks) step(run);
    step(run, dodge(-1, 0));
    expect(of(run, COMBAT_EVENTS.dodged)).toHaveLength(2);
  });

  it('conserva el esquive en curso cuando se guarda y se carga', () => {
    const run = setup();
    step(run, dodge(0, 1));
    const loaded = deserialize(serialize(run.world));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.world.player).toEqual(run.world.player);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks esquivando', () => {
    const once = (): number => {
      const world = worldWith({ seed: 7, player: { x: 30, y: 30 }, zombies: [[34, 30]] });
      runTicks(world, 1000, {
        script: (t) => (t % 13 === 0 ? dodge(Math.cos(t), Math.sin(t)) : null),
      });
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_DODGE);
  });
});
