import { describe, expect, it } from 'vitest';
import { contentWithWalls, ctxFor, runTicks, TEST_CONTENT } from '../../tests/builders';
import { ticksPerHour } from '../core/calendar';
import { hashWorld } from '../core/hash';
import type { SimContent } from '../tick';
import { cropSlot, TILLED } from '../world/farm';
import { createWorld, type World } from '../world/world';
import { FARM_EVENTS, updateFarm, WITHER } from './farm';
import { updateFields } from './fields';
import { MYCELIUM_EVENTS, NODE_REASON, updateMycelium } from './mycelium';
import { updateWeather } from './weather';

const GOLDEN_MYCELIUM = 2911183921;
const TPH = ticksPerHour(TEST_CONTENT.config.ticksPerDay);
const SAT = TEST_CONTENT.mycelium.saturation;
/** Nodos sin espera ni tirón de la red: cada test que los mira los activa. */
const NODE = { sporesPerHour: 1, max: 64, drainRadius: 0, drainFraction: 0, minHoursBetween: 0 };

/**
 * Franja de 8×1 tiles: el tile 0 a la sombra total, el resto a pleno sol. Pesos redondos, ajenos al balance:
 * con humedad 0,6 la sombra apunta a 24 + 140 · 0,6 = 108 (satura) y el sol a 24 − `sun` (por defecto 4).
 */
function strip(sun = 20): SimContent {
  const base = contentWithWalls(8, 1, []);
  const shade = [1, 0, 0, 0, 0, 0, 0, 0];
  const target = { moisture: 40, shade: 140, organic: 80, airborne: 0, network: 0, puddle: 0, sun, drainage: 0 };
  return {
    ...base,
    terrain: { ...base.terrain, shade },
    mycelium: { ...TEST_CONTENT.mycelium, approachPerHour: 0.01, targetMax: 110, target, node: NODE },
  };
}

function setup(content: SimContent = strip()): { world: World; content: SimContent } {
  const world = createWorld(7, content);
  world.farm.moisture.fill(0.6);
  return { world, content };
}

/** Corre `count` pasadas horarias desde el tick `from` y devuelve los eventos emitidos. */
function hours(
  world: World,
  content: SimContent,
  count: number,
  from = 0,
): { type: string; actors: readonly number[]; cause: number | null; id: number }[] {
  const ctx = ctxFor(world, content);
  const out: { type: string; actors: readonly number[]; cause: number | null; id: number }[] = [];
  for (let h = 0; h < count; h++) {
    world.tick = from + h * TPH;
    ctx.events.length = 0;
    updateMycelium(world, ctx);
    for (const e of ctx.events) out.push({ type: e.type, actors: [...e.actors], cause: e.cause, id: e.id });
  }
  return out;
}

describe('mycelium', () => {
  it('sube a la sombra húmeda y baja al sol cuando pasan las horas', () => {
    const { world, content } = setup();
    world.mycelium.spore.fill(30);
    hours(world, content, 48);
    expect(world.mycelium.spore[0]).toBeGreaterThan(30);
    expect(world.mycelium.spore[4]).toBeLessThan(30);
  });

  it('solo cambia a la hora en punto', () => {
    const { world, content } = setup();
    world.mycelium.spore.fill(30);
    world.tick = 1;
    updateMycelium(world, ctxFor(world, content));
    expect(world.mycelium.spore[0]).toBe(30);
  });

  it('no cambia en invierno: el hongo duerme', () => {
    const { world, content } = setup();
    world.mycelium.spore.fill(30);
    const winter = 3 * content.config.daysPerSeason * content.config.ticksPerDay;
    hours(world, content, 24, winter);
    expect(world.mycelium.spore[0]).toBe(30);
  });

  it('brota un nodo a la sombra cuando la casilla satura, y suelta esporas al aire de su celda', () => {
    const { world, content } = setup();
    world.mycelium.spore[0] = SAT - 1e-4;
    const events = hours(world, content, 1);
    expect(events).toEqual([
      { type: MYCELIUM_EVENTS.node, actors: [0, NODE_REASON.shade], cause: null, id: expect.any(Number) as number },
    ]);
    expect(world.mycelium.nodeCount).toBe(1);
    expect(world.mycelium.spore[0]).toBe(SAT);
    expect(world.fields.spores[0]).toBe(content.mycelium.node.sporesPerHour);
  });

  it('no brota en un tile bloqueado o tapado por una copa, aunque sature', () => {
    const base = strip();
    const blocked = [1, 0, 0, 0, 0, 0, 0, 0];
    const content = { ...base, terrain: { ...base.terrain, blocked } };
    const { world } = setup(content);
    world.mycelium.spore[0] = SAT - 1e-4;
    expect(hours(world, content, 3)).toEqual([]);
    expect(world.mycelium.spore[0]).toBeGreaterThan(SAT - 0.01);
  });

  it('cría menos hongo a la sombra seca que a la húmeda', () => {
    const { world, content } = setup();
    world.mycelium.spore.fill(30);
    world.farm.moisture[0] = 0;
    hours(world, content, 48);
    expect(world.mycelium.spore[0]).toBeLessThan(30);
  });

  it('se come la cosecha con el nodo como causa cuando brota bajo un cultivo', () => {
    const { world, content } = setup();
    world.mycelium.spore[0] = SAT - 1e-4;
    world.farm.tilled[0] = TILLED.yes;
    world.farm.crop[0] = cropSlot(world.farm, 'wheat');
    world.farm.growth[0] = 0.5;
    const events = hours(world, content, 1);
    const node = events.find((e) => e.type === MYCELIUM_EVENTS.node);
    const withered = events.find((e) => e.type === FARM_EVENTS.withered);
    expect(withered?.actors[2]).toBe(WITHER.spores);
    expect(withered?.cause).toBe(node?.id);
    expect(world.farm.crop[0]).toBe(0);
    expect(world.farm.tilled[0]).toBe(TILLED.no);
  });

  it('cría más hongo y brota con el charco como motivo cuando la casilla está encharcada', () => {
    const base = strip();
    const content = { ...base, mycelium: { ...base.mycelium, target: { ...base.mycelium.target, puddle: 300 } } };
    const { world } = setup(content);
    world.mycelium.spore.fill(30);
    world.farm.puddle[4] = 0.5;
    hours(world, content, 24);
    expect(world.mycelium.spore[4]).toBeGreaterThan(world.mycelium.spore[5] ?? 0);
    world.mycelium.spore[4] = SAT - 1e-4;
    const events = hours(world, content, 1, 24 * TPH);
    expect(events.find((e) => e.type === MYCELIUM_EVENTS.node)?.actors).toEqual([4, NODE_REASON.puddle]);
  });

  it('da como causa el cultivo podrido cuando lo que más empuja son sus restos', () => {
    const { world, content } = setup(strip(0));
    world.mycelium.spore[4] = SAT - 1e-4;
    world.farm.tilled[4] = TILLED.withered;
    world.farm.plantEvent[4] = 41;
    const events = hours(world, content, 1);
    expect(events[0]?.actors).toEqual([4, NODE_REASON.organic]);
    expect(events[0]?.cause).toBe(41);
  });

  it('no brota más nodos cuando la región ya tiene el máximo', () => {
    const { world, content } = setup(strip(0));
    const capped = { ...content, mycelium: { ...content.mycelium, node: { ...content.mycelium.node, max: 1 } } };
    world.mycelium.spore[0] = SAT - 1e-4;
    hours(world, capped, 1);
    world.mycelium.spore[1] = SAT - 1e-4;
    world.farm.tilled[1] = TILLED.withered;
    hours(world, capped, 1, TPH);
    expect(world.mycelium.nodeCount).toBe(1);
    expect(world.mycelium.spore[1]).toBeLessThan(SAT);
  });

  it('brota uno solo y el resto espera saturado cuando varias casillas saturan antes de minHoursBetween', () => {
    const base = strip(0);
    const content = { ...base, mycelium: { ...base.mycelium, node: { ...NODE, minHoursBetween: 3 } } };
    const { world } = setup(content);
    for (const t of [1, 2, 3]) {
      world.mycelium.spore[t] = SAT - 1e-4;
      world.farm.tilled[t] = TILLED.withered;
    }
    const sprouted = (from: number, count: number): number =>
      hours(world, content, count, from).filter((e) => e.type === MYCELIUM_EVENTS.node).length;
    expect(sprouted(0, 1)).toBe(1);
    expect(sprouted(TPH, 2)).toBe(0); // horas 1 y 2: aún no han pasado 3
    expect(sprouted(3 * TPH, 1)).toBe(1);
    const waiting = [1, 2, 3].filter((t) => (world.mycelium.spore[t] ?? 0) < SAT);
    expect(waiting).toHaveLength(1);
    expect(world.mycelium.spore[waiting[0] ?? 0]).toBeGreaterThan(SAT - 0.01);
  });

  it('tira de la red alrededor cuando brota, sin tocar a los nodos que ya había', () => {
    const base = strip();
    const content = { ...base, mycelium: { ...base.mycelium, node: { ...NODE, drainRadius: 2, drainFraction: 0.5 } } };
    const { world } = setup(content);
    world.mycelium.spore.fill(40);
    world.mycelium.spore[0] = SAT - 1e-4;
    hours(world, content, 1);
    // El tirón llega después del paso horario de esos tiles (que a pleno sol y 0,6 de humedad bajan un poco).
    expect(world.mycelium.spore[2]).toBeLessThan(21);
    expect(world.mycelium.spore[3]).toBeGreaterThan(39);
    expect(world.mycelium.spore[0]).toBe(SAT);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks', () => {
    const once = (): number =>
      hashWorld(runTicks(7, 1000, { systems: [updateWeather, updateFarm, updateMycelium, updateFields] }));
    expect(once()).toBe(once());
    expect(once()).toBe(GOLDEN_MYCELIUM);
  });
});
