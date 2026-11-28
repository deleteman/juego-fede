import { describe, expect, it } from 'vitest';
import { contentWithWalls, TEST_CONTENT, worldWith, type WorldSpec } from '../../tests/builders';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type SimContent, type TickCtx } from '../tick';
import { createFields } from '../world/fields';
import type { World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { updateFields } from './fields';
import { HEARTH_EVENTS, updateHearth } from './hearth';
import { updateMovement } from './movement';
import { updateZombies, ZOMBIE_EVENTS } from './zombies';
import { DAY, kindOf, NIGHT, of, place, power, rig, wire, type Rig } from '../../tests/traps-rig';
import { TRAP_EVENTS, updateTraps } from './traps';
import { spawnErrante } from './zombies-sense';

// Golden de 1.000 ticks: seed 7, hogar encendido y 4 errantes alrededor de la casa.
const GOLDEN_LURE = 619278251;
const HOUSE = TEST_CONTENT.sites['house'];
if (HOUSE === undefined) throw new Error('falta el solar house en content');
const [BX, BY] = HOUSE.bed;
const [WX, WY] = HOUSE.window;
const SIGHT = HOUSE.hearth.sightTiles;
/** Con ticksPerDay = 100 (TEST_CONTENT), el tick 0 es medianoche y el 50 mediodía. */
const MIDNIGHT = 0;
const NOON = 50;
const SYSTEMS = [updateMovement, updateHearth, updateFields, updateZombies];

type Run = { world: World; ctx: TickCtx; content: SimContent; events: SimEvent[] };

function setup(spec: WorldSpec): Run {
  const content = contentWithWalls(64, 64, []);
  const world = worldWith({ player: { x: BX + 0.5, y: BY + 0.5 }, ...spec });
  Object.assign(world.fields, createFields(content));
  world.sites.stage[0] = HOUSE?.stages.length ?? 0;
  return { world, ctx: createCtx(world, content), content, events: [] };
}

function step(run: Run, n: number): void {
  for (let i = 0; i < n; i++) {
    tick(run.world, run.ctx, SYSTEMS);
    run.events.push(...run.ctx.events);
  }
}

const state = (run: Run, i = 0): number => run.world.zombies.agents.state[i] ?? -1;

describe('zombies-lure', () => {
  it('va a la ventana encendida cuando la ve de noche desde más lejos de lo que ve al jugador', () => {
    const far = Math.min(SIGHT - 1, 12);
    const run = setup({ tick: MIDNIGHT, zombies: [[WX + 0.5, WY + 0.5 + far]] });
    step(run, 2);
    expect(state(run)).toBe(ZSTATE.investigate);
    expect(run.world.zombies.agents.memX[0]).toBeCloseTo(WX + 0.5);
    expect(run.world.zombies.agents.memY[0]).toBeCloseTo(WY + 0.5);
    const [lured] = run.events.filter((e) => e.type === ZOMBIE_EVENTS.lured);
    const [lit] = run.events.filter((e) => e.type === HEARTH_EVENTS.lit);
    expect(lured?.actors[0]).toBe(1);
    expect(lured?.cause).toBe(lit?.id);
  });

  it('se acerca a la ventana tick a tick mientras el hogar arde', () => {
    const start = 8;
    const run = setup({ tick: MIDNIGHT, zombies: [[WX + 0.5, WY + 0.5 + start]] });
    step(run, 20); // sigue de noche en TEST_CONTENT; a investigateSpeed avanza ~0,8 tiles
    const t = run.world.zombies.agents;
    expect(state(run)).toBe(ZSTATE.investigate);
    expect((t.y[0] ?? 0) - (WY + 0.5)).toBeLessThan(start - 0.5);
    expect(t.x[0] ?? 0).toBeCloseTo(WX + 0.5, 1);
  });

  it('no la ve cuando está más allá de su alcance, tras los muros o de día', () => {
    const beyond = setup({ tick: MIDNIGHT, zombies: [[WX + 0.5, WY + 0.5 + SIGHT + 2]] });
    const behind = setup({ tick: MIDNIGHT, zombies: [[WX + 0.5, 0.5]] });
    const day = setup({ tick: NOON, zombies: [[WX + 0.5, WY + 5.5]] });
    for (const run of [beyond, behind, day]) {
      step(run, 2);
      expect(run.events.filter((e) => e.type === ZOMBIE_EVENTS.lured)).toHaveLength(0);
    }
    expect(state(beyond)).toBe(ZSTATE.drift);
    expect(state(behind)).toBe(ZSTATE.drift);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con el hogar encendido', () => {
    const once = (): number => {
      const ring: [number, number][] = [
        [WX + 0.5, WY + 10.5],
        [WX + 9.5, WY + 3.5],
        [WX + 12.5, WY - 4.5],
        [WX - 3.5, WY + 7.5],
      ];
      const run = setup({ tick: MIDNIGHT, zombies: ring });
      step(run, 1000);
      return hashWorld(run.world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_LURE);
  });

  /** Foco en (12, 5) encendido por un NO sin entrada, con su batería y la del NO; un errante a `dy` tiles al sur. */
  function spotlightRig(at: number, dy: number): Rig {
    const r = rig(at);
    const not = place(r, 'logic-not', 10, 5);
    const spot = place(r, 'spotlight', 12, 5);
    power(r, not, 10, 7);
    power(r, spot, 12, 7);
    wire(r, not, spot);
    r.world.zombies.seeded = 1;
    spawnErrante(r.world.zombies, 12.5, 5.5 + dy);
    for (let k = 0; k < 2; k++) {
      tick(r.world, r.ctx, [updateTraps, updateZombies]);
      r.events.push(...r.ctx.events);
    }
    return r;
  }

  it('de noche va al foco encendido que ve, y la Crónica lo atribuye a su disparo', () => {
    const r = spotlightRig(NIGHT, 15);
    const t = r.world.zombies.agents;
    expect(t.state[0]).toBe(ZSTATE.investigate);
    expect(t.memX[0]).toBeCloseTo(12.5);
    expect(t.memY[0]).toBeCloseTo(5.5);
    const fired = of(r, TRAP_EVENTS.fired).find((e) => e.actors[0] === kindOf('spotlight'));
    const [lured] = of(r, ZOMBIE_EVENTS.lured);
    expect(lured?.actors).toEqual([1, 1 + kindOf('spotlight'), 5 * r.world.farm.width + 12]);
    expect(lured?.cause).toBe(fired?.id);
  });

  it('de día el foco alumbra pero no atrae', () => {
    const r = spotlightRig(DAY, 15);
    expect(r.world.zombies.agents.state[0]).toBe(ZSTATE.drift);
    expect(of(r, ZOMBIE_EVENTS.lured)).toHaveLength(0);
  });
});
