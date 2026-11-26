import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { farmTables } from '../systems/farm-tables';
import { putUnits } from '../systems/storage-ops';
import { createCtx } from '../tick';
import { cropSlot } from '../world/farm';
import { NO_TILE } from '../world/storage';
import type { World } from '../world/world';
import {
  CHOICE,
  CONTEXT,
  contextAction,
  createContextAction,
  cropsInSeason,
  placesOf,
  sellPrice,
} from './context-action';
import { createFrame, readSnapshot, snapshotBytes, writeSnapshot } from './snapshot';

const { width: W, height: H } = TEST_CONTENT.terrain;
const places = placesOf(TEST_CONTENT);
const farFromPlaces = (i: number): boolean =>
  places.every((p) => Math.hypot(p.x - (i % W), p.y - Math.floor(i / W)) > 3);
/** Un tile labrable lejos de todo lugar, con un vecino a la izquierda donde poner al jugador. */
const T = farmTables(TEST_CONTENT).tillable.findIndex((v, i) => v === 1 && i % W > 0 && farFromPlaces(i));
const TX = T % W;
const TY = Math.floor(T / W);

/** `tool` es lo que lleva en la mano: por defecto, las manos. */
function actionAt(world: World, tx = TX, ty = TY, tool = 'hands'): ReturnType<typeof createContextAction> {
  const buf = new ArrayBuffer(snapshotBytes(W, H));
  writeSnapshot(world, TEST_CONTENT, buf);
  const frame = createFrame(W, H);
  readSnapshot(buf, frame);
  return contextAction(frame, TEST_CONTENT, tx, ty, createContextAction(), tool);
}

const HOUSE = TEST_CONTENT.sites['house'];
if (HOUSE === undefined) throw new Error('falta el solar house en content');
const [DX, DY] = HOUSE.door;
/** Un muro de la fachada (no la puerta, que es la cocina): ahí se levanta. */
const [WX, WY] = HOUSE.walls.find(([x, y]) => y === DY && x !== DX) ?? [0, 0];

/** Mediodía: de madrugada, sin nada que hacer, la acción sería refugiarse. */
const NOON = TEST_CONTENT.config.ticksPerDay / 2;
const nextTo = (): World => worldWith({ tick: NOON, player: { x: TX - 0.5, y: TY + 0.5 } });

describe('contextAction', () => {
  it('propone labrar un tile labrable al alcance cuando lleva la pala', () => {
    expect(T).toBeGreaterThan(0);
    expect(actionAt(nextTo(), TX, TY, 'shovel')).toMatchObject({ kind: CONTEXT.till, x: TX, y: TY });
  });

  it('no propone labrar cuando lleva las manos, el hacha o un arma a distancia', () => {
    for (const tool of ['hands', 'axe', 'slingshot', 'firecracker', 'nada'])
      expect(actionAt(nextTo(), TX, TY, tool).kind, tool).toBe(CONTEXT.none);
  });

  it('sin objetivo de día deja el botón apagado (none): nunca silba', () => {
    expect(actionAt(nextTo(), TX + 3, TY).kind).toBe(CONTEXT.none);
  });

  it('propone sembrar, regar y cosechar según el estado del tile', () => {
    const world = nextTo();
    world.farm.tilled[T] = 1;
    expect(actionAt(world).kind).toBe(CONTEXT.plant);
    world.farm.crop[T] = cropSlot(world.farm, 'wheat');
    world.farm.growth[T] = 0.4;
    expect(actionAt(world).kind).toBe(CONTEXT.water);
    world.farm.growth[T] = 1;
    expect(actionAt(world).kind).toBe(CONTEXT.harvest);
  });

  it('no propone sembrar, regar ni cosechar cuando lleva la pala, y tampoco labrar lo ya labrado', () => {
    const world = nextTo();
    world.farm.tilled[T] = 1;
    expect(actionAt(world, TX, TY, 'shovel').kind).toBe(CONTEXT.none);
    world.farm.crop[T] = cropSlot(world.farm, 'wheat');
    world.farm.growth[T] = 0.4;
    expect(actionAt(world, TX, TY, 'shovel').kind).toBe(CONTEXT.none);
    world.farm.growth[T] = 1;
    expect(actionAt(world, TX, TY, 'axe').kind).toBe(CONTEXT.none);
  });

  it('no propone labor sobre un nodo de micelio', () => {
    const world = nextTo();
    world.mycelium.nodeTile[world.mycelium.nodeCount++] = T;
    expect(actionAt(world).kind).toBe(CONTEXT.none);
  });

  it('con la pala solo labra aunque lleve cal o cerillas; a mano encala, prende o elige entre las dos', () => {
    const world = nextTo();
    const ctx = createCtx(world, TEST_CONTENT);
    putUnits(world, ctx, 'lime', 1, 'backpack', NO_TILE, 1, 1);
    expect(actionAt(world, TX, TY, 'shovel')).toMatchObject({ kind: CONTEXT.till, choices: CHOICE.till });
    expect(actionAt(world)).toMatchObject({ kind: CONTEXT.lime, choices: CHOICE.lime });
    putUnits(world, ctx, 'matches', 1, 'backpack', NO_TILE, 1, 1);
    expect(actionAt(world)).toMatchObject({ kind: CONTEXT.choose, choices: CHOICE.lime | CHOICE.ignite });
    expect(actionAt(world, TX, TY, 'shovel').choices).toBe(CHOICE.till);
  });

  it('en un nodo encala o prende directamente con una sola herramienta y elige con las dos', () => {
    const world = nextTo();
    const ctx = createCtx(world, TEST_CONTENT);
    world.mycelium.nodeTile[world.mycelium.nodeCount++] = T;
    putUnits(world, ctx, 'matches', 1, 'backpack', NO_TILE, 1, 1);
    expect(actionAt(world)).toMatchObject({ kind: CONTEXT.ignite, x: TX, y: TY, choices: CHOICE.ignite });
    putUnits(world, ctx, 'lime', 1, 'backpack', NO_TILE, 1, 1);
    expect(actionAt(world)).toMatchObject({ kind: CONTEXT.choose, choices: CHOICE.lime | CHOICE.ignite });
  });

  it('no ofrece prender una casilla que ya arde o que es ceniza', () => {
    const world = nextTo();
    world.mycelium.nodeTile[world.mycelium.nodeCount++] = T;
    putUnits(world, createCtx(world, TEST_CONTENT), 'matches', 1, 'backpack', NO_TILE, 1, 1);
    world.fire.left[T] = 2;
    expect(actionAt(world).kind).toBe(CONTEXT.none);
    world.fire.left[T] = 0;
    world.fire.ash[T] = 4;
    expect(actionAt(world).kind).toBe(CONTEXT.none);
  });

  it('propone recoger antes que cualquier labor cuando hay un montón en el suelo', () => {
    const world = nextTo();
    putUnits(world, createCtx(world, TEST_CONTENT), 'wheat', 2, 'ground', T, 1, 1);
    expect(actionAt(world).kind).toBe(CONTEXT.pickup);
    // Con la pala no se recoge, y el montón tapa el labrado.
    expect(actionAt(world, TX, TY, 'shovel').kind).toBe(CONTEXT.none);
  });

  it('abre el lugar cuando se apunta a su tile o, sin labor posible, el más cercano al alcance', () => {
    const silo = places.find((p) => p.id === 'silo');
    if (silo === undefined) throw new Error('falta el silo en content');
    const world = worldWith({ player: { x: silo.x, y: silo.y + 1 } });
    expect(actionAt(world, silo.x, silo.y)).toMatchObject({ kind: CONTEXT.open, place: { id: 'silo', kind: 'store' } });
    expect(actionAt(world, -5, -5).place?.id).toBeDefined();
  });

  it('propone refugiarse de noche junto a la cama de la casa y nada lejos de ella', () => {
    const { ticksPerDay, duskHour } = TEST_CONTENT.config;
    const dusk = Math.round((duskHour / 24) * ticksPerDay);
    const far = worldWith({ tick: dusk, player: { x: TX - 0.5, y: TY + 0.5 } });
    expect(actionAt(far, TX + 3, TY).kind).toBe(CONTEXT.none);
    expect(actionAt(far, TX, TY, 'shovel').kind).toBe(CONTEXT.till);
    const [BX, BY] = HOUSE.bed;
    const atBed = worldWith({ tick: dusk, player: { x: BX, y: BY } });
    expect(actionAt(atBed, BX + 4, BY).kind).toBe(CONTEXT.sleep);
  });

  it('propone levantar un solar sin terminar con las manos y nada cuando está en pie', () => {
    const world = worldWith({ tick: NOON, player: { x: WX, y: WY + 1 } });
    expect(actionAt(world, WX, WY)).toMatchObject({ kind: CONTEXT.build, x: WX, y: WY });
    expect(actionAt(world, WX, WY, 'shovel').kind).not.toBe(CONTEXT.till);
    world.sites.stage[0] = HOUSE.stages.length;
    expect(actionAt(world, WX, WY).kind).not.toBe(CONTEXT.build);
  });

  it('no propone golpear a un zombie al otro lado del muro cuando el jugador está dentro de la casa', () => {
    const [ix, iy, , ih] = HOUSE.interior;
    const y = iy + ih - 1; // la fila de dentro pegada a la fachada
    const world = worldWith({ tick: NOON, player: { x: ix + 0.5, y: y + 0.9 }, zombies: [[ix + 0.5, y + 2.1]] });
    world.sites.stage[0] = HOUSE.stages.length;
    expect(actionAt(world, ix, y, 'shovel').kind).not.toBe(CONTEXT.attack);
    world.sites.stage[0] = 0; // en ruina no hay muro: sí
    expect(actionAt(world, ix, y, 'shovel').kind).toBe(CONTEXT.attack);
  });

  it('no propone nada mientras el jugador duerme', () => {
    const world = nextTo();
    world.player.sleeping = 1;
    expect(actionAt(world).kind).toBe(CONTEXT.none);
  });

  it('propone golpear con un arma cuerpo a cuerpo cuando un zombie está a su alcance', () => {
    const reach = TEST_CONTENT.weapons['shovel']?.reachTiles ?? 0;
    const world = worldWith({
      tick: NOON,
      player: { x: TX - 0.5, y: TY + 0.5 },
      zombies: [[TX - 0.5 + reach - 0.1, TY + 0.5]],
    });
    expect(actionAt(world, TX, TY, 'shovel')).toMatchObject({ kind: CONTEXT.attack, x: TX, y: TY });
    // A mano o con un arma a distancia no se golpea: lo que admita la herramienta (aquí, nada).
    expect(actionAt(world).kind).toBe(CONTEXT.none);
    expect(actionAt(world, TX, TY, 'slingshot').kind).toBe(CONTEXT.none);
    world.zombies.agents.x[0] = TX - 0.5 + reach + 0.5;
    expect(actionAt(world, TX, TY, 'shovel').kind).toBe(CONTEXT.till);
  });

  it('propone forcejear ante todo cuando un zombie lo tiene agarrado', () => {
    const world = worldWith({ tick: NOON, player: { x: TX - 1, y: TY }, zombies: [[TX - 1, TY]] });
    world.player.grabbedBy = world.zombies.agents.indexToId[0] ?? 0;
    expect(actionAt(world, TX, TY, 'shovel').kind).toBe(CONTEXT.struggle);
  });

  it('da los cultivos de la estación y el precio del vendedor', () => {
    const spring = cropsInSeason(TEST_CONTENT, 0);
    for (const id of spring) expect(TEST_CONTENT.crops[id]?.seasons).toContain('spring');
    const wheat = TEST_CONTENT.items['wheat'];
    expect(sellPrice(TEST_CONTENT, 'peddler', 'wheat')).toBe(Math.round((wheat?.baseValue ?? 0) * 1));
    expect(sellPrice(TEST_CONTENT, 'nadie', 'wheat')).toBeNull();
  });
});
