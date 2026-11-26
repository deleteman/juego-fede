import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith, type Script } from '../../tests/builders';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { hashWorld } from '../core/hash';
import { wallsBetweenTiles } from '../core/line-of-sight';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, tick } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { treeLayers } from '../world/trees';
import { applyCommand, type World } from '../world/world';
import { SITE_EVENTS } from './build';
import { farmTables, tillableAt } from './farm-tables';
import { putUnits } from './storage-ops';
import { storageTables } from './storage-tables';
import { TOOL_REJECT } from './tool-commands';

const C = TEST_CONTENT;
const W = C.terrain.width;
const HOUSE = C.sites['house'];
if (HOUSE === undefined) throw new Error('falta el solar house en content');
const [DX, DY] = HOUSE.door;
const WOOD = HOUSE.item;
/** Tile golpeado (el último actor de los eventos de obra): la puerta. */
const DOOR_TILE = DY * W + DX;
const CARRIED = storageTables(C).carried;
/** Golpes que pide cada etapa: los de leña más los martillazos. */
const TAPS = HOUSE.stages.map((s) => s.wood + s.hits);
const WALLS_AT = HOUSE.stages.findIndex((s) => s.id === HOUSE.wallsAfter) + 1;
const tapsUntil = (stages: number): number => TAPS.slice(0, stages).reduce((a, b) => a + b, 0);
const WOOD_ALL = HOUSE.stages.reduce((a, s) => a + s.wood, 0);

const build = (tool = 'hands', x = DX, y = DY): Command => ({ type: 'build', x, y, tool });
const taps = (n: number): Command[] => Array.from({ length: n }, () => build());

/** Jugador justo delante de la puerta, con `wood` de leña en la mochila. */
function worldAtDoor(wood: number, player = { x: DX, y: DY + 1 }): World {
  const world = worldWith({ player });
  if (wood > 0) putUnits(world, createCtx(world, C), WOOD, wood, CARRIED, NO_TILE, 1, 1);
  return world;
}

/** Aplica `cmds` en ticks sin sistemas; devuelve el mundo y los eventos. */
function buildWith(cmds: readonly Command[], world: World = worldAtDoor(WOOD_ALL)) {
  const ctx = createCtx(world, C);
  const events: SimEvent[] = [];
  for (const cmd of cmds) {
    applyCommand(world, cmd);
    tick(world, ctx, []);
    events.push(...ctx.events);
  }
  return { world, events };
}

/** Línea de lado a lado de la huella por la cama: atraviesa los dos muros laterales. */
const [OX] = HOUSE.origin;
const BY = HOUSE.bed[1];
const wallsAcross = (world: World): number =>
  wallsBetweenTiles(treeLayers(world.trees, C), OX, BY, OX + HOUSE.size[0] - 1, BY, 8);

/** Golden de determinismo: cambia solo con intención (el commit explica por qué). */
const GOLDEN = 1423321214;

describe('build', () => {
  it('aporta una leña de la mochila por golpe y suena donde golpea', () => {
    const { world, events } = buildWith(taps(1));
    const first = HOUSE.stages[0]?.wood ?? 0;
    expect(events.find((e) => e.type === SITE_EVENTS.supplied)?.actors).toEqual([0, 0, first - 1, DOOR_TILE]);
    expect(unitsOf(world.storage, WOOD, CARRIED, NO_TILE)).toBe(WOOD_ALL - 1);
    expect(world.sites.progress[0]).toBe(1);
    expect(world.fields.soundCount).toBe(1);
  });

  it('martilla cuando la leña de la etapa ya está y la termina al último golpe', () => {
    const { world, events } = buildWith(taps(TAPS[0] ?? 0));
    const stage0 = HOUSE.stages[0] ?? { wood: 0, hits: 0 };
    expect(events.filter((e) => e.type === SITE_EVENTS.supplied)).toHaveLength(stage0.wood);
    expect(events.filter((e) => e.type === SITE_EVENTS.hit)).toHaveLength(stage0.hits - 1);
    expect(events.at(-1)?.type).toBe(SITE_EVENTS.stage);
    expect([world.sites.stage[0], world.sites.progress[0]]).toEqual([1, 0]);
  });

  it('rechaza el golpe sin leña en la mochila y no avanza la obra', () => {
    const { world, events } = buildWith(taps(1), worldAtDoor(0));
    expect(events[0]?.actors).toEqual([TOOL_REJECT.noItem]);
    expect(world.sites.progress[0]).toBe(0);
  });

  it('alza muros que tapan la vista al terminar las paredes, no antes', () => {
    const before = buildWith(taps(tapsUntil(WALLS_AT) - 1));
    expect(wallsAcross(before.world)).toBe(0);
    const { world, events } = buildWith(taps(tapsUntil(WALLS_AT)));
    expect(events.at(-1)?.actors).toEqual([0, WALLS_AT - 1, 1, DOOR_TILE]);
    expect(wallsAcross(world)).toBe(2);
    const l = treeLayers(world.trees, C);
    for (const [x, y] of HOUSE.walls) expect(l.blocked[y * W + x]).toBe(1);
    expect(l.blocked[DY * W + DX]).toBe(0);
  });

  it('saca a la casilla libre más cercana a quien estaba sobre un muro al alzarse', () => {
    // Un zombie en medio del muro del fondo (tres filas) y el jugador en la fachada, a alcance de la puerta, en una
    // casilla que la ruina y el cimiento dejan libre (las de sus muñones ya lo sacan antes, lejos de la puerta): el
    // borde izquierdo de la de la derecha de la puerta.
    const world = worldAtDoor(WOOD_ALL, { x: DX + 1.05, y: DY + 0.5 });
    const [bx] = HOUSE.bed;
    const fresh = worldWith({ zombies: [[bx + 0.5, 2.5]] });
    Object.assign(world.zombies, fresh.zombies);
    buildWith(taps(tapsUntil(WALLS_AT)), world);
    const l = treeLayers(world.trees, C);
    const on = (x: number, y: number): number => l.blocked[Math.floor(y) * W + Math.floor(x)] ?? 0;
    expect(on(world.player.x, world.player.y)).toBe(0);
    const z = world.zombies.agents;
    expect(z.count).toBe(1);
    expect(on(z.x[0] ?? 0, z.y[0] ?? 0)).toBe(0);
    expect(z.y[0]).toBeLessThan(1); // sale por detrás (fuera), no al interior
  });

  it('saca de encima de un mueble al zombie que estaba en su casilla al dejar la casa en pie', () => {
    const [bx, by] = HOUSE.bed;
    const world = worldAtDoor(WOOD_ALL);
    Object.assign(world.zombies, worldWith({ zombies: [[bx + 0.5, by + 0.5]] }).zombies);
    buildWith(taps(tapsUntil(HOUSE.stages.length)), world);
    const solid = treeLayers(world.trees, C).solid;
    expect(solid[by * W + bx]).not.toBe(0);
    const z = world.zombies.agents;
    expect(solid[Math.floor(z.y[0] ?? 0) * W + Math.floor(z.x[0] ?? 0)]).toBe(0);
  });

  it('suelta los muñones de la ruina que el cimiento ya no tiene', () => {
    const [ruin = [], foundation = []] = HOUSE.solids;
    const gone = ruin.find(([x, y]) => !foundation.some(([a, b]) => a === x && b === y));
    if (gone === undefined) throw new Error('la ruina no tiene muñones que se recojan');
    const world = worldAtDoor(WOOD_ALL);
    const solidAt = (): number => treeLayers(world.trees, C).solid[gone[1] * W + gone[0]] ?? 0;
    createCtx(world, C);
    expect(solidAt()).not.toBe(0);
    buildWith(taps(tapsUntil(1)), world);
    expect(solidAt()).toBe(0);
  });

  it('deja la casa en pie con la última etapa y rechaza seguir levantando', () => {
    const { world, events } = buildWith(taps(tapsUntil(HOUSE.stages.length) + 1));
    const built = events.find((e) => e.type === SITE_EVENTS.built);
    expect(built?.actors).toEqual([0, HOUSE.stages.length - 1, 0, DOOR_TILE]);
    expect(world.sites.stage[0]).toBe(HOUSE.stages.length);
    expect(events.at(-1)?.actors).toEqual([TOOL_REJECT.built]);
    expect(unitsOf(world.storage, WOOD, CARRIED, NO_TILE)).toBe(0);
  });

  it('cierra la puerta al dejar la casa en pie y saca hacia fuera al zombie que estaba en ella', () => {
    const world = worldAtDoor(WOOD_ALL);
    const fresh = worldWith({ zombies: [[DX + 0.5, DY + 0.5]] });
    Object.assign(world.zombies, fresh.zombies);
    buildWith(taps(tapsUntil(HOUSE.stages.length - 1)), world);
    expect(treeLayers(world.trees, C).blocked[DOOR_TILE]).toBe(0);
    buildWith(taps(TAPS.at(-1) ?? 0), world);
    expect(treeLayers(world.trees, C).blocked[DOOR_TILE]).toBe(1);
    const z = world.zombies.agents;
    expect(Math.floor(z.y[0] ?? 0)).toBe(DY + 1); // fuera, delante de la puerta
    expect([world.player.x, world.player.y]).toEqual([DX, DY + 1]);
  });

  it('rechaza levantar con la pala, fuera del solar o fuera de alcance', () => {
    const shovel = buildWith([build('shovel')]);
    expect(shovel.events[0]?.actors[0]).toBe(TOOL_REJECT.wrongTool);
    expect(shovel.world.sites.progress[0]).toBe(0);
    // Primer tile a la derecha de la huella, con el jugador al lado.
    const east = HOUSE.origin[0] + HOUSE.size[0];
    const outside = buildWith([build('hands', east, DY + 2)], worldAtDoor(WOOD_ALL, { x: east + 0.5, y: DY + 1.5 }));
    expect(outside.events[0]?.actors).toEqual([TOOL_REJECT.noSite]);
    const far = buildWith([build()], worldAtDoor(WOOD_ALL, { x: DX + 4, y: DY + 1 }));
    expect(far.events[0]?.actors).toEqual([TOOL_REJECT.outOfReach]);
  });

  it('no deja labrar dentro de la huella', () => {
    const t = farmTables(C);
    const [ox, oy] = HOUSE.origin;
    for (let y = oy; y < oy + HOUSE.size[1]; y++)
      for (let x = ox; x < ox + HOUSE.size[0]; x++) expect(tillableAt(t, new Uint8Array(W * W), y * W + x)).toBe(false);
  });

  it('conserva la etapa y los muros cuando se guarda y se carga', () => {
    const { world } = buildWith(taps(tapsUntil(WALLS_AT) + 2));
    const back = deserialize(serialize(world));
    if (!back.ok) throw new Error(back.reason);
    createCtx(back.world, C);
    expect([back.world.sites.stage[0], back.world.sites.progress[0]]).toEqual([WALLS_AT, 2]);
    expect(wallsAcross(back.world)).toBe(2);
    expect(hashWorld(back.world)).toBe(hashWorld(world));
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks levantando', () => {
    const script: Script = (t) => (t % 20 === 0 ? build() : null);
    const run = (): number => hashWorld(runTicks(worldAtDoor(WOOD_ALL), 1000, { script }));
    expect(run()).toBe(run());
    expect(run()).toBe(GOLDEN);
  });
});
