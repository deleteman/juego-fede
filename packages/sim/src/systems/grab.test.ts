import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, tick, type TickCtx } from '../tick';
import { agentIndex, NO_AGENT } from '../world/agents';
import { applyCommand, type World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { COMBAT_EVENTS, COMBAT_REJECT, updateCombat } from './combat';
import { EXPOSURE_EVENTS } from './exposure';
import { GRAB_EVENTS, healOvernight, updateGrab } from './grab';
import { updateMovement } from './movement';

const GOLDEN_GRAB = 2034778458;
const GRAB = TEST_CONTENT.combat.grab;
const STRUGGLE: Command = { type: 'struggle' };

type Run = { world: World; ctx: TickCtx; events: SimEvent[] };

/** Jugador en (10, 10) y un errante persiguiéndolo a `gap` tiles. */
function setup(gap = 0.5): Run {
  const world = worldWith({ player: { x: 10, y: 10 }, zombies: [[10 + gap, 10]] });
  world.zombies.agents.state[0] = ZSTATE.chase;
  return { world, ctx: createCtx(world, TEST_CONTENT), events: [] };
}

function step(run: Run, command: Command | null = null): void {
  if (command !== null) applyCommand(run.world, command);
  tick(run.world, run.ctx, [updateMovement, updateCombat, updateGrab]);
  run.events.push(...run.ctx.events);
}

const of = (run: Run, type: string): SimEvent[] => run.events.filter((e) => e.type === type);

describe('grab', () => {
  it('agarra al jugador y le sube la exposición cuando un zombie que persigue llega al contacto', () => {
    const run = setup();
    step(run);
    const p = run.world.player;
    expect(p.grabbedBy).toBe(run.world.zombies.agents.indexToId[0]);
    expect(p.exposure).toBeCloseTo(GRAB.exposure);
    expect(of(run, GRAB_EVENTS.grabbed)).toHaveLength(1);
    step(run, { type: 'setMoveIntent', dx: 1, dy: 0 });
    expect(p.x).toBe(10); // agarrado no anda
  });

  it('no agarra cuando el jugador es invulnerable, el zombie no persigue o está lejos', () => {
    const arrange: ((r: Run) => void)[] = [
      (r) => (r.world.player.invulnUntil = 5),
      (r) => (r.world.zombies.agents.state[0] = ZSTATE.investigate),
      (r) => (r.world.zombies.agents.x[0] = 10 + GRAB.contactTiles + 0.1),
    ];
    for (const a of arrange) {
      const run = setup();
      a(run);
      step(run);
      expect(run.world.player.grabbedBy).toBe(NO_AGENT);
    }
  });

  it('se suelta, derriba y aparta al zombie, que pierde el interés, cuando da los toques rápidos a tiempo', () => {
    const run = setup();
    step(run);
    const grabbed = of(run, GRAB_EVENTS.grabbed)[0];
    for (let k = 0; k < GRAB.taps; k++) step(run, STRUGGLE);
    const p = run.world.player;
    const t = run.world.zombies.agents;
    expect(p.grabbedBy).toBe(NO_AGENT);
    expect(p.invulnUntil).toBe(run.world.tick - 1 + GRAB.releaseInvulnTicks);
    const released = of(run, GRAB_EVENTS.released)[0];
    expect(t.state[0]).toBe(ZSTATE.down);
    expect(t.memC[0]).toBe((released?.id ?? -2) + 1); // el remate apuntará al forcejeo
    expect(t.calm[0]).toBe(run.world.tick - 1 + GRAB.calmTicks);
    expect(t.x[0] ?? 0).toBeGreaterThan(10.5 + GRAB.pushTiles - 0.1);
    expect(released?.cause).toBe(grabbed?.id);
    expect(of(run, GRAB_EVENTS.bitten)).toHaveLength(0);
    expect(run.world.player.wound).toBe(0);
  });

  it('muerde, hiere la pierna y sube la exposición cuando el jugador no se suelta a tiempo', () => {
    const run = setup();
    step(run);
    for (let k = 0; k < GRAB.taps - 1; k++) step(run, STRUGGLE);
    while (run.world.tick <= GRAB.biteTicks) step(run);
    const p = run.world.player;
    const bitten = of(run, GRAB_EVENTS.bitten);
    expect(bitten).toHaveLength(1);
    expect(bitten[0]?.cause).toBe(of(run, GRAB_EVENTS.grabbed)[0]?.id);
    expect(of(run, GRAB_EVENTS.wounded)[0]?.cause).toBe(bitten[0]?.id);
    expect(of(run, EXPOSURE_EVENTS.rose).some((e) => e.cause === bitten[0]?.id)).toBe(true);
    expect(p.wound).toBe(1);
    expect(p.exposure).toBeCloseTo(GRAB.exposure + GRAB.biteExposure);
    expect(p.grabbedBy).toBe(NO_AGENT);
    expect(run.world.zombies.agents.state[0]).toBe(ZSTATE.drift); // saciado, se aparta
    run.world.zombies.agents.state[0] = ZSTATE.chase;
    run.world.player.invulnUntil = 0;
    step(run); // aunque vuelva a perseguir, recién mordido no agarra: está calmado
    expect(p.grabbedBy).toBe(NO_AGENT);
  });

  it('rechaza golpear, lanzar, esquivar y dormir cuando está agarrado', () => {
    const run = setup();
    step(run);
    step(run, { type: 'attack', weapon: 'axe', x: 10.5, y: 10 });
    step(run, { type: 'throw', weapon: 'slingshot', x: 14, y: 10 });
    step(run, { type: 'dodge', dx: 1, dy: 0 });
    const reasons = of(run, COMBAT_EVENTS.rejected).map((e) => e.actors[0]);
    expect(reasons).toEqual([COMBAT_REJECT.grabbed, COMBAT_REJECT.grabbed, COMBAT_REJECT.grabbed]);
    expect(agentIndex(run.world.zombies.agents, run.world.player.grabbedBy)).toBe(0);
  });

  it('ignora los toques cuando no hay agarrón', () => {
    const run = setup(5);
    step(run, STRUGGLE);
    expect(run.world.player.grabTaps).toBe(0);
    expect(run.events).toHaveLength(0);
  });

  it('cojea con la pierna herida y se cura tras las noches de content', () => {
    const run = setup(5);
    run.world.player.wound = 1;
    step(run, { type: 'setMoveIntent', dx: 1, dy: 0 });
    const speed = TEST_CONTENT.config.playerSpeed;
    expect(run.world.player.x).toBeCloseTo(10 + speed * TEST_CONTENT.body.wound.limpSpeed);
    const nights = TEST_CONTENT.body.wound.nightsToHeal;
    for (let n = 1; n < nights; n++) healOvernight(run.world, run.ctx, 99);
    expect(run.world.player.wound).toBe(1);
    healOvernight(run.world, run.ctx, 99);
    expect(run.world.player.wound).toBe(0);
    expect(run.ctx.events.at(-1)).toMatchObject({ type: GRAB_EVENTS.healed, cause: 99 });
  });

  it('conserva el agarrón en curso cuando se guarda y se carga', () => {
    const run = setup();
    step(run);
    step(run, STRUGGLE);
    const loaded = deserialize(serialize(run.world));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.world.player).toEqual(run.world.player);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con zombies y toques', () => {
    const once = (): number => {
      const world = worldWith({
        seed: 7,
        player: { x: 30, y: 30 },
        zombies: [
          [32, 30],
          [30, 33],
          [27, 28],
        ],
      });
      runTicks(world, 1000, { script: (t) => (t % 4 === 0 ? STRUGGLE : null) });
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_GRAB);
  });
});
