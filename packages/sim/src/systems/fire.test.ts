import { describe, expect, it } from 'vitest';
import { contentWithWalls, runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import { CHRONICLE_TEMPLATES } from '../chronicle';
import { ticksPerHour } from '../core/calendar';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { createCtx, tick, type SimContent, type System } from '../tick';
import { cropSlot, TILLED } from '../world/farm';
import { FUEL } from '../world/fire';
import { NO_TILE } from '../world/storage';
import { applyCommand, createWorld, type World } from '../world/world';
import { updateFarm } from './farm';
import { updateFields } from './fields';
import { FIRE_EVENTS, updateFire } from './fire';
import { fireTables } from './fire-tables';
import { CLEARED_BY, MYCELIUM_EVENTS, updateMycelium } from './mycelium';
import { putUnits } from './storage-ops';
import { TOOL_EVENTS, TOOL_REJECT } from './tool-commands';
import { updateWeather } from './weather';

const GOLDEN_FIRE = 2515325391;
const MEADOW = TEST_CONTENT.soilOrder.indexOf('meadow');
const GRAVEL = TEST_CONTENT.soilOrder.indexOf('gravel');
const WIND_FROM_WEST = 6; // sopla hacia +x
const TPH = ticksPerHour(TEST_CONTENT.config.ticksPerDay);
const P = TEST_CONTENT.fire;

/**
 * Pradera de `w`×`h` (o el suelo de `soil(x, y)`), sin sombra ni estructuras. Probabilidad de prender redonda y
 * alta, ajena al balance: los tests miran la mecánica, no el tamaño de un incendio con el contenido real.
 */
function field(w: number, h: number, soil: (x: number, y: number) => number = () => MEADOW): SimContent {
  const base = contentWithWalls(w, h, []);
  const soils: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) soils.push(soil(x, y));
  return { ...base, terrain: { ...base.terrain, soil: soils }, fire: { ...TEST_CONTENT.fire, spreadChance: 0.3 } };
}

type Run = { world: World; events: SimEvent[]; step: (cmd?: Command) => void; steps: (n: number) => void };

/** Mundo seco con el jugador en (px, py), cerillas y cal en la mochila y viento del oeste; solo corre el fuego. */
function setup(content: SimContent, px: number, py: number, seed = 7, systems: readonly System[] = [updateFire]): Run {
  const world = createWorld(seed, content);
  world.player.x = px;
  world.player.y = py;
  world.weather.windDir = WIND_FROM_WEST;
  world.farm.moisture.fill(0.2);
  const ctx = createCtx(world, content);
  putUnits(world, ctx, 'matches', 5, 'backpack', NO_TILE, 1, 1);
  putUnits(world, ctx, 'lime', 5, 'backpack', NO_TILE, 1, 1);
  const events: SimEvent[] = [];
  const step = (cmd?: Command): void => {
    if (cmd !== undefined) applyCommand(world, cmd);
    tick(world, ctx, systems);
    events.push(...ctx.events);
  };
  return {
    world,
    events,
    step,
    steps: (n) => {
      for (let i = 0; i < n; i++) step();
    },
  };
}

const byId = (events: SimEvent[], id: number | null): SimEvent | undefined => events.find((e) => e.id === id);

describe('fire', () => {
  it('quema el trigo cuando se enciende la hierba a barlovento, y la Crónica lo cuenta con su causa', () => {
    const content = field(10, 3);
    const run = setup(content, 1, 1);
    const f = run.world.farm;
    for (let y = 0; y < 3; y++) {
      for (let x = 6; x < 9; x++) {
        const i = y * 10 + x;
        f.tilled[i] = TILLED.yes;
        f.crop[i] = cropSlot(f, 'wheat');
        f.growth[i] = 0.5;
      }
    }
    run.step({ type: 'ignite', x: 1, y: 1, tool: 'hands' });
    run.steps(600);

    const burned = run.events.filter((e) => e.type === FIRE_EVENTS.cropBurned);
    expect(burned.length).toBeGreaterThan(0);
    const spread = byId(run.events, burned[0]?.cause ?? null);
    expect(spread?.type).toBe(FIRE_EVENTS.spread);
    expect(spread?.actors.slice(2)).toEqual([FUEL.grass, FUEL.crop]);
    expect(byId(run.events, spread?.cause ?? null)?.type).toBe(FIRE_EVENTS.ignited);
    const line = CHRONICLE_TEMPLATES[FIRE_EVENTS.cropBurned]?.(burned[0] as SimEvent, content);
    expect(line?.key).toBe('chronicle.crop.burned');
    expect(line?.params['crop']).toEqual({ key: 'crop.wheat.name' });
    expect(run.events.some((e) => e.type === FIRE_EVENTS.out)).toBe(true);
  });

  it('corre más a favor del viento que en contra', () => {
    let downwind = 0;
    let upwind = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const run = setup(field(21, 1), 10, 0, seed);
      run.step({ type: 'ignite', x: 10, y: 0, tool: 'hands' });
      run.steps(400);
      for (let x = 0; x < 21; x++) {
        if ((run.world.fire.ash[x] ?? 0) === 0) continue;
        if (x > 10) downwind++;
        if (x < 10) upwind++;
      }
    }
    expect(downwind).toBeGreaterThan(upwind * 2);
    const t = fireTables(TEST_CONTENT);
    expect(t.sideChance[4 * WIND_FROM_WEST + 1]).toBeGreaterThan(t.sideChance[4 * WIND_FROM_WEST] ?? 1);
  });

  it('no cruza una franja labrada y vacía: es un cortafuegos', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const run = setup(field(9, 3), 1, 1, seed);
      for (let y = 0; y < 3; y++) run.world.farm.tilled[y * 9 + 4] = TILLED.yes;
      run.step({ type: 'ignite', x: 1, y: 1, tool: 'hands' });
      run.steps(600);
      for (let y = 0; y < 3; y++) for (let x = 4; x < 9; x++) expect(run.world.fire.ash[y * 9 + x]).toBe(0);
    }
  });

  it('se apaga antes cuando llueve', () => {
    const ticksToOut = (precip: number): number => {
      const run = setup(field(1, 1), 0, 0);
      run.world.weather.precip = precip;
      run.step({ type: 'ignite', x: 0, y: 0, tool: 'hands' });
      let t = 1;
      while (run.world.fire.count > 0 && t < 1000) {
        run.step();
        t++;
      }
      return t;
    };
    expect(ticksToOut(1)).toBeLessThan(ticksToOut(0));
  });

  it('deja ceniza que no arde hasta pasadas ashHours horas', () => {
    const run = setup(field(1, 1), 0, 0);
    run.step({ type: 'ignite', x: 0, y: 0, tool: 'hands' });
    while (run.world.fire.count > 0) run.step();
    expect(run.world.fire.ash[0]).toBeGreaterThan(0);
    run.step({ type: 'ignite', x: 0, y: 0, tool: 'hands' });
    expect(run.events.at(-1)?.actors[0]).toBe(TOOL_REJECT.notFlammable);
    run.steps(P.ashHours * TPH + TPH);
    expect(run.world.fire.ash[0]).toBe(0);
    expect(run.world.fire.ashCount).toBe(0);
  });

  it('mata el nodo, las esporas de la casilla y las del aire cuando prende', () => {
    const run = setup(field(4, 4), 1, 1);
    const m = run.world.mycelium;
    m.nodeTile[0] = 5;
    m.nodeEvent[0] = 99;
    m.nodeCount = 1;
    m.spore[5] = 100;
    run.world.fields.spores[0] = 10;
    run.step({ type: 'ignite', x: 1, y: 1, tool: 'hands' });
    expect(m.nodeCount).toBe(0);
    expect(m.spore[5]).toBe(0);
    expect(run.world.fields.spores[0]).toBeLessThanOrEqual(10 * P.airSporeKeep + 1e-6); // cada casilla que prende en la celda las vuelve a quemar
    const cleared = run.events.find((e) => e.type === MYCELIUM_EVENTS.cleared);
    expect(cleared?.actors).toEqual([5, CLEARED_BY.fire]);
    expect(byId(run.events, cleared?.cause ?? null)?.type).toBe(FIRE_EVENTS.ignited);
  });

  it('suena al prender, alumbra mientras arde y quita la luz al apagarse', () => {
    const run = setup(field(1, 1), 0, 0);
    run.step({ type: 'ignite', x: 0, y: 0, tool: 'hands' });
    expect(run.world.fields.soundCount).toBe(1);
    run.steps(P.stepTicks);
    expect(run.world.fields.lightCount).toBe(1);
    while (run.world.fire.count > 0) run.step();
    expect(run.world.fields.lightCount).toBe(0);
  });

  it('rechaza encender sin cerillas, donde no hay qué quemar, lo que ya arde y lo que queda lejos', () => {
    const run = setup(
      field(3, 1, (x) => (x === 2 ? GRAVEL : MEADOW)),
      1.5,
      0.5,
    );
    run.step({ type: 'ignite', x: 2, y: 0, tool: 'hands' });
    run.step({ type: 'ignite', x: 1, y: 0, tool: 'hands' });
    run.step({ type: 'ignite', x: 1, y: 0, tool: 'hands' });
    run.world.player.x = 0.5;
    run.world.player.y = 0.5;
    run.step({ type: 'ignite', x: 2, y: 0, tool: 'hands' });
    run.step({ type: 'ignite', x: 9, y: 0, tool: 'hands' });
    const rejects = run.events.filter((e) => e.type === TOOL_EVENTS.rejected).map((e) => e.actors[0]);
    expect(rejects).toEqual([
      TOOL_REJECT.notFlammable,
      TOOL_REJECT.burning,
      TOOL_REJECT.outOfReach,
      TOOL_REJECT.outOfBounds,
    ]);
    const empty = setup(field(1, 1), 0, 0);
    empty.world.storage.count = 0;
    empty.step({ type: 'ignite', x: 0, y: 0, tool: 'hands' });
    expect(empty.events.at(-1)?.actors[0]).toBe(TOOL_REJECT.noItem);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks con un incendio', () => {
    const once = (): number => {
      const world = worldWith({ seed: 7 });
      const ctx = createCtx(world, TEST_CONTENT);
      putUnits(world, ctx, 'matches', 3, 'backpack', NO_TILE, 1, 1);
      const meadow = TEST_CONTENT.terrain.soil.findIndex(
        (s, i) => s === MEADOW && fireTables(TEST_CONTENT).staticFuel[i] !== 0,
      );
      world.player.x = meadow % TEST_CONTENT.terrain.width;
      world.player.y = Math.floor(meadow / TEST_CONTENT.terrain.width);
      const [x, y] = [world.player.x, world.player.y];
      return hashWorld(
        runTicks(world, 1000, {
          systems: [updateWeather, updateFarm, updateFire, updateMycelium, updateFields],
          script: (t) => (t === 0 ? { type: 'ignite', x, y, tool: 'hands' } : null),
        }),
      );
    };
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_FIRE);
  });
});
