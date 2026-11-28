import type { Weapon } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, SYSTEMS, tick, type SimContent, type System, type TickCtx } from '../tick';
import { applyCommand, type World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { COMBAT_EVENTS, COMBAT_REJECT, updateCombat } from './combat';
import { loudestAt } from './fields-query';
import { updateFields } from './fields';

const GOLDEN_COMBAT = 3302795955;
function weapon(id: string): Weapon {
  const w = TEST_CONTENT.weapons[id];
  if (w === undefined) throw new Error(`falta el arma ${id}`);
  return w;
}
const [SHOVEL, AXE, SLING, CRACKER] = ['shovel', 'axe', 'slingshot', 'firecracker'].map(weapon) as [
  Weapon,
  Weapon,
  Weapon,
  Weapon,
];
const MAX = TEST_CONTENT.combat.stamina.max;
const PER_TICK = TEST_CONTENT.combat.stamina.perTick;

type Run = { world: World; ctx: TickCtx; events: SimEvent[] };

function setup(zombies: readonly (readonly [number, number])[], content: SimContent = TEST_CONTENT): Run {
  const world = worldWith({ player: { x: 10, y: 10 }, zombies });
  return { world, ctx: createCtx(world, content), events: [] };
}

function step(
  run: Run,
  command: Command | null = null,
  systems: readonly System[] = [updateCombat, updateFields],
): void {
  if (command !== null) applyCommand(run.world, command);
  tick(run.world, run.ctx, systems);
  run.events.push(...run.ctx.events);
}

/** Avanza hasta que el arma vuelve a estar lista. */
function cool(run: Run): void {
  while (run.world.tick < run.world.player.readyTick) step(run);
}

const attack = (weapon: string, x: number, y: number): Command => ({ type: 'attack', weapon, x, y });
const of = (run: Run, type: string): SimEvent[] => run.events.filter((e) => e.type === type);

describe('combat', () => {
  it('define cada arma por sus propiedades cuando se leen del contenido', () => {
    const [shovel, axe, sling, cracker] = [SHOVEL, AXE, SLING, CRACKER];
    expect(shovel).toMatchObject({ delivery: 'melee', damage: 'blunt' });
    expect(shovel?.pushTiles).toBeGreaterThan(0);
    expect(axe).toMatchObject({ delivery: 'melee', damage: 'cut', pushTiles: 0 });
    expect(axe?.cooldownTicks).toBeGreaterThan(shovel?.cooldownTicks ?? Infinity); // lenta
    expect(sling).toMatchObject({ delivery: 'ranged', damage: 'light' }); // silenciosa al disparar; suena donde cae
    expect(sling?.reachTiles).toBeGreaterThan(Math.max(shovel?.reachTiles ?? 0, axe?.reachTiles ?? 0));
    expect(cracker).toMatchObject({ delivery: 'thrown', damage: 'none' });
    for (const w of [shovel, axe, sling]) expect(cracker?.noise).toBeGreaterThan(w?.noise ?? Infinity);
    expect(TEST_CONTENT.combat.kit).toEqual(['shovel', 'axe', 'slingshot', 'firecracker']);
  });

  it('aturde y aparta al zombie cuando le da con la pala', () => {
    const run = setup([[11, 10]]);
    step(run, attack('shovel', 11, 10));
    const t = run.world.zombies.agents;
    expect(t.state[0]).toBe(ZSTATE.stunned);
    expect(t.x[0]).toBeCloseTo(11 + SHOVEL.pushTiles);
    expect(of(run, COMBAT_EVENTS.stunned)).toHaveLength(1);
    expect(run.world.player.stamina).toBeCloseTo(MAX - SHOVEL.staminaCost + PER_TICK);
    expect(run.world.player.readyTick).toBe(SHOVEL.cooldownTicks);
  });

  it('derriba al zombie cuando la pala le da aturdido', () => {
    const run = setup([[11, 10]]);
    step(run, attack('shovel', 11, 10));
    cool(run);
    run.world.player.x = run.world.zombies.agents.x[0] ?? 0;
    step(run, attack('shovel', run.world.player.x, 10));
    expect(run.world.zombies.agents.state[0]).toBe(ZSTATE.down);
  });

  it('derriba con el hacha y remata al derribado con el segundo golpe', () => {
    const run = setup([[11, 10]]);
    step(run, attack('axe', 11, 10));
    expect(run.world.zombies.agents.state[0]).toBe(ZSTATE.down);
    cool(run);
    step(run, attack('axe', 11, 10));
    expect(run.world.zombies.agents.count).toBe(0);
    const [downed] = of(run, COMBAT_EVENTS.downed);
    expect(of(run, COMBAT_EVENTS.killed)[0]?.cause).toBe(downed?.id);
  });

  it('levanta al derribado cuando pasan downTicks y lo manda a donde está el jugador', () => {
    const run = setup([[11, 10]]);
    step(run, attack('axe', 11, 10));
    for (let i = 0; i < TEST_CONTENT.combat.downTicks; i++) step(run);
    const t = run.world.zombies.agents;
    expect(t.state[0]).toBe(ZSTATE.investigate);
    expect(t.memX[0]).toBeCloseTo(10);
    const [downed] = of(run, COMBAT_EVENTS.downed);
    expect(of(run, COMBAT_EVENTS.rose)[0]).toMatchObject({ actors: [1], cause: downed?.id });
  });

  it('deja quieto al derribado cuando corren todos los sistemas', () => {
    const run = setup([[11, 10]]);
    step(run, attack('axe', 11, 10), SYSTEMS);
    for (let i = 0; i < 20; i++) step(run, null, SYSTEMS);
    expect(run.world.zombies.agents.x[0]).toBeCloseTo(11);
    expect(run.world.zombies.agents.state[0]).toBe(ZSTATE.down);
  });

  it('rechaza el golpe sin objetivo cuando el zombie está al otro lado del muro de la casa', () => {
    const house = TEST_CONTENT.sites['house'];
    if (house === undefined) throw new Error('falta la casa');
    const [ix, iy, , ih] = house.interior;
    const y = iy + ih - 1;
    const run = setup([[ix + 0.5, y + 2.1]]);
    run.world.player.x = ix + 0.5;
    run.world.player.y = y + 0.9;
    run.world.sites.stage[0] = house.stages.length;
    run.ctx = createCtx(run.world, TEST_CONTENT);
    step(run, attack('shovel', ix + 0.5, y + 2.1));
    expect(of(run, COMBAT_EVENTS.rejected).map((e) => e.actors[0])).toEqual([COMBAT_REJECT.noTarget]);
  });

  it('golpea al zombie al alcance más cercano al punto apuntado', () => {
    const run = setup([
      [11, 10],
      [10, 11],
    ]);
    step(run, attack('axe', 10, 11.2));
    expect(run.world.zombies.agents.state[1]).toBe(ZSTATE.down);
    expect(run.world.zombies.agents.state[0]).toBe(ZSTATE.drift);
  });

  it('rechaza el golpe cuando el arma, el aliento, el brazo o el objetivo no acompañan', () => {
    const cases: [string, number, (r: Run) => void][] = [
      ['rake', COMBAT_REJECT.notInKit, () => {}],
      ['slingshot', COMBAT_REJECT.notMelee, () => {}],
      ['axe', COMBAT_REJECT.notReady, (r) => (r.world.player.readyTick = 5)],
      ['axe', COMBAT_REJECT.tired, (r) => (r.world.player.stamina = 1)],
      ['axe', COMBAT_REJECT.noTarget, (r) => (r.world.zombies.agents.x[0] = 15)],
    ];
    for (const [weapon, reason, arrange] of cases) {
      const run = setup([[11, 10]]);
      arrange(run);
      step(run, attack(weapon, 11, 10));
      expect(of(run, COMBAT_EVENTS.rejected)[0]?.actors, weapon).toEqual([reason]);
      expect(run.world.zombies.agents.state[0], weapon).toBe(ZSTATE.drift);
    }
  });

  it('remata en silencio con el hacha y con estruendo cuando el arma es ruidosa', () => {
    const hearing = TEST_CONTENT.zombies.errante.hearing;
    const loudest = (content: SimContent): number => {
      const run = setup([[11, 10]], content);
      step(run, attack('axe', 11, 10));
      cool(run);
      step(run, attack('axe', 11, 10));
      expect(of(run, COMBAT_EVENTS.killed)).toHaveLength(1);
      const out = new Float64Array(2);
      let max = 0;
      for (let i = 0; i < 10; i++) {
        max = Math.max(max, loudestAt(run.world, content, 15, 10, out)[0] ?? 0);
        step(run);
      }
      return max;
    };
    expect(loudest(TEST_CONTENT)).toBeLessThan(hearing);
    const loudAxe = { ...TEST_CONTENT.weapons, axe: { ...AXE, noise: CRACKER.noise } };
    expect(loudest({ ...TEST_CONTENT, weapons: loudAxe })).toBeGreaterThanOrEqual(hearing);
  });

  it('conserva la resistencia, el cooldown y el derribo cuando se guarda y se carga', () => {
    const run = setup([[11, 10]]);
    step(run, attack('axe', 11, 10));
    const loaded = deserialize(serialize(run.world));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.world.player.stamina).toBe(run.world.player.stamina);
    expect(loaded.world.player.readyTick).toBe(run.world.player.readyTick);
    expect(loaded.world.zombies.agents.hold[0]).toBe(run.world.zombies.agents.hold[0]);
    expect(hashWorld(loaded.world)).toBe(hashWorld(run.world));
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks golpeando', () => {
    const once = (): number => {
      const world = worldWith({
        seed: 7,
        player: { x: 20, y: 20 },
        zombies: [
          [22, 20],
          [20, 23],
          [18, 18],
          [25, 25],
        ],
      });
      const weapons = ['axe', 'shovel'];
      runTicks(world, 1000, {
        script: (t) => (t % 9 === 0 ? attack(weapons[(t / 9) % 2] ?? 'axe', 21, 20) : null),
      });
      expect(world.zombies.agents.count).toBeLessThan(4); // alguno llega y cae
      return hashWorld(world);
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_COMBAT);
  });
});
