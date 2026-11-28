import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { projectilesBytes } from './serialize-projectiles';
import { runTicks, TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx } from '../tick';
import { createFarm, cropSlot, emptyFarm } from '../world/farm';
import { emptyFields } from '../world/fields';
import { createStorage, emptyStorage } from '../world/storage';
import { applyCommand, NO_EVENT, type World } from '../world/world';
import { emptyFire } from '../world/fire';
import { emptyProjectiles } from '../world/projectiles';
import { emptyMycelium } from '../world/mycelium';
import { emptyZombies } from '../world/zombies';
import type { Command } from './commands';
import { hashWorld } from './hash';
import { BODY_BYTES, COMBAT_BYTES, deserialize, serialize } from './serialize';
import { sitesBytes } from './serialize-sites';
import { emptyTraps } from '../world/traps';
import { trapsBytes } from './serialize-traps';
import { corpsesBytes } from './serialize-corpses';
import { treesBytes } from './serialize-trees';
import { emptySites } from '../world/sites';
import { emptyTrees } from '../world/trees';
import { emptyCorpses } from '../world/corpses';

function roundTrip(world: World): World {
  const result = deserialize(serialize(world));
  if (!result.ok) throw new Error(result.reason);
  return result.world;
}

const commandArb: fc.Arbitrary<Command> = fc.oneof(
  fc.constant<Command>({ type: 'noop' }),
  fc.constant<Command>({ type: 'whistle' }),
  fc.record({ dx: fc.double(), dy: fc.double() }).map(({ dx, dy }): Command => ({ type: 'setMoveIntent', dx, dy })),
  fc
    .record({
      x: fc.integer({ min: -1, max: 0xfffe }),
      y: fc.integer({ min: -1, max: 0xfffe }),
      type: fc.constantFrom('till', 'water', 'harvest', 'pickup', 'lime', 'ignite'),
      tool: fc.stringMatching(/^[a-z-]{0,12}$/),
    })
    .map(({ x, y, type, tool }): Command => ({ type, x, y, tool })),
  fc
    .record({
      x: fc.integer({ min: 0, max: 0xfffe }),
      y: fc.integer({ min: 0, max: 0xfffe }),
      crop: fc.stringMatching(/^[a-z-]{1,12}$/),
      tool: fc.stringMatching(/^[a-z-]{0,12}$/),
    })
    .map(({ x, y, crop, tool }): Command => ({ type: 'plant', x, y, crop, tool })),
  fc
    .record({
      vendor: fc.stringMatching(/^[a-z-]{1,12}$/),
      item: fc.stringMatching(/^[a-z-]{1,12}$/),
      qty: fc.nat(0xffff),
    })
    .map(({ vendor, item, qty }): Command => ({ type: 'buy', vendor, item, qty })),
);

const worldArb = fc
  .record({
    seed: fc.integer({ min: 0, max: 0xffffffff }),
    tick: fc.integer({ min: 0, max: 0xffffffff }),
    nextEventId: fc.integer({ min: 0, max: 0xffffffff }),
    streams: fc.dictionary(
      fc.stringMatching(/^[a-z.]{1,24}$/),
      fc.array(fc.integer({ min: 0, max: 0xffffffff }), { minLength: 4, maxLength: 4 }),
    ),
    player: fc.tuple(fc.double(), fc.double(), fc.double(), fc.double()),
    weather: fc.tuple(
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 7 }),
      fc.integer({ min: 0, max: 0xffffffff }),
    ),
    commands: fc.array(commandArb, { maxLength: 20 }),
  })
  .map(({ seed, tick, nextEventId, streams, player, weather, commands }): World => {
    const world = worldWith({ seed, tick });
    world.nextEventId = nextEventId;
    [world.player.x, world.player.y, world.player.intentX, world.player.intentY] = player;
    [world.weather.precip, world.weather.windDir, world.weather.seasonEvent] = weather;
    for (const [name, words] of Object.entries(streams)) world.rng.set(name, Uint32Array.from(words));
    for (const command of commands) applyCommand(world, command);
    return world;
  });

/** Guardado v1 a mano: sin jugador, una secuencia 'probe' y un noop en cola. */
function v1Save(): ArrayBuffer {
  const buf = new ArrayBuffer(6 + 12 + 2 + (1 + 5 + 16) + 4 + 1);
  const view = new DataView(buf);
  let o = 0;
  view.setUint32(o, 0x43425242, true);
  view.setUint16((o += 4), 1, true);
  view.setUint32((o += 2), 7, true);
  view.setUint32((o += 4), 42, true);
  view.setUint32((o += 4), 3, true);
  view.setUint16((o += 4), 1, true);
  view.setUint8((o += 2), 5);
  o += 1;
  for (const c of 'probe') view.setUint8(o++, c.charCodeAt(0));
  for (let w = 1; w <= 4; w++, o += 4) view.setUint32(o, w, true);
  view.setUint32(o, 1, true);
  view.setUint8(o + 4, 0);
  return buf;
}

/** Guardado v2 a mano: jugador en (1.5, -2), sin bloque de clima, sin secuencias ni comandos. */
function v2Save(): ArrayBuffer {
  const buf = new ArrayBuffer(6 + 12 + 32 + 2 + 4);
  const view = new DataView(buf);
  view.setUint32(0, 0x43425242, true);
  view.setUint16(4, 2, true);
  view.setUint32(6, 7, true);
  view.setUint32(10, 42, true);
  view.setUint32(14, 3, true);
  view.setFloat64(18, 1.5, true);
  view.setFloat64(26, -2, true);
  return buf;
}

describe('serialize', () => {
  it('conserva el World completo cuando se guarda y se carga', () => {
    const world = runTicks(7, 50);
    applyCommand(world, { type: 'noop' });
    const back = roundTrip(world);
    createCtx(back, TEST_CONTENT); // como al cargar: rehace lo derivado de content (lo sólido de los solares)
    expect(back).toEqual(world);
  });

  it('hace la ida y vuelta idéntica cuando el World es cualquiera', () => {
    fc.assert(
      fc.property(worldArb, (world) => {
        const back = roundTrip(world);
        expect(back).toEqual(world);
        expect(hashWorld(back)).toBe(hashWorld(world));
      }),
    );
  });

  it('da el mismo binario cuando las secuencias se crearon en otro orden', () => {
    const a = worldWith();
    a.rng.set('farm', Uint32Array.of(1, 2, 3, 4)).set('zombies', Uint32Array.of(5, 6, 7, 8));
    const b = worldWith();
    b.rng.set('zombies', Uint32Array.of(5, 6, 7, 8)).set('farm', Uint32Array.of(1, 2, 3, 4));
    expect(hashWorld(a)).toBe(hashWorld(b));
  });

  it('migra un guardado v1 con el jugador quieto en el origen cuando se carga', () => {
    const result = deserialize(v1Save());
    if (!result.ok) throw new Error(result.reason);
    const expected = worldWith({ seed: 7, tick: 42 });
    expected.nextEventId = 3;
    expected.rng.set('probe', Uint32Array.of(1, 2, 3, 4));
    applyCommand(expected, { type: 'noop' });
    Object.assign(expected.farm, emptyFarm(0, 0)); // sin granja ni almacenes hasta createCtx
    Object.assign(expected.storage, emptyStorage(0));
    Object.assign(expected.fields, emptyFields(0, 0, 0, 0, 0));
    Object.assign(expected.zombies, emptyZombies());
    Object.assign(expected.mycelium, emptyMycelium(0, 0, 0));
    Object.assign(expected.fire, emptyFire(0, 0, 0));
    Object.assign(expected.projectiles, emptyProjectiles(0));
    Object.assign(expected.trees, emptyTrees(0, 0));
    Object.assign(expected.sites, emptySites(0));
    Object.assign(expected.traps, emptyTraps(1, 1));
    Object.assign(expected.corpses, emptyCorpses(0, 0));
    expected.player.stamina = 0; // sin bloque combat: carga sin aliento y lo recupera en segundos
    expect(result.world).toEqual(expected);
  });

  it('migra un guardado v2 con tiempo seco, viento del norte y sin estación en curso cuando se carga', () => {
    const result = deserialize(v2Save());
    if (!result.ok) throw new Error(result.reason);
    const expected = worldWith({ seed: 7, tick: 42, player: { x: 1.5, y: -2 } });
    expected.nextEventId = 3;
    Object.assign(expected.farm, emptyFarm(0, 0));
    Object.assign(expected.storage, emptyStorage(0));
    Object.assign(expected.fields, emptyFields(0, 0, 0, 0, 0));
    Object.assign(expected.zombies, emptyZombies());
    Object.assign(expected.mycelium, emptyMycelium(0, 0, 0));
    Object.assign(expected.fire, emptyFire(0, 0, 0));
    Object.assign(expected.projectiles, emptyProjectiles(0));
    Object.assign(expected.trees, emptyTrees(0, 0));
    Object.assign(expected.sites, emptySites(0));
    Object.assign(expected.traps, emptyTraps(1, 1));
    Object.assign(expected.corpses, emptyCorpses(0, 0));
    expected.player.stamina = 0; // sin bloque combat: carga sin aliento y lo recupera en segundos
    expect(result.world).toEqual(expected);
    expect(result.world.weather).toEqual({ precip: 0, windDir: 0, seasonEvent: NO_EVENT, rainEvent: NO_EVENT });
  });

  it('migra un guardado v13 sin bloque combat: sin aliento y con el brazo listo', () => {
    const world = worldWith();
    world.player.readyTick = 30;
    const full = new Uint8Array(serialize(world));
    // Tras los bloques combat, body y projectiles solo quedan las secuencias de rng (vacías: u16) y los comandos (u32).
    const tail =
      COMBAT_BYTES +
      BODY_BYTES +
      projectilesBytes(world.projectiles) +
      treesBytes(world.trees) +
      sitesBytes(world.sites) +
      trapsBytes(world.traps) +
      corpsesBytes(world.corpses);
    const at = full.byteLength - 2 - 4 - tail;
    const out = new Uint8Array(full.byteLength - tail);
    out.set(full.subarray(0, at));
    out.set(full.subarray(at + tail), at);
    new DataView(out.buffer).setUint16(4, 13, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.player).toMatchObject({ stamina: 0, readyTick: 0 });
  });

  it('crea la granja y los almacenes de content cuando un guardado antiguo se liga a su contexto', () => {
    const result = deserialize(v2Save());
    if (!result.ok) throw new Error(result.reason);
    createCtx(result.world, TEST_CONTENT);
    expect(result.world.farm).toEqual(createFarm(TEST_CONTENT));
    expect(result.world.storage).toEqual(createStorage(TEST_CONTENT));
  });

  it('conserva la granja cuando hay tiles labrados y cultivos plantados', () => {
    const world = worldWith();
    const f = world.farm;
    f.tilled[3] = 1;
    f.crop[3] = cropSlot(f, 'wheat');
    f.growth[3] = 0.25;
    f.dryHours[3] = 7;
    f.plantEvent[3] = 41;
    f.moisture[3] = 0.6;
    expect(roundTrip(world)).toEqual(world);
  });

  it('rechaza el guardado cuando la versión es desconocida', () => {
    const buf = serialize(worldWith());
    new DataView(buf).setUint16(4, 999, true);
    expect(deserialize(buf)).toEqual({ ok: false, reason: 'versión de guardado desconocida: 999' });
  });

  it('rechaza el guardado cuando el magic no coincide', () => {
    const buf = serialize(worldWith());
    new DataView(buf).setUint32(0, 0, true);
    expect(deserialize(buf).ok).toBe(false);
  });

  it('rechaza el guardado cuando está truncado o le sobran bytes', () => {
    const buf = serialize(runTicks(7, 10));
    expect(deserialize(buf.slice(0, buf.byteLength - 3))).toEqual({ ok: false, reason: 'guardado truncado' });
    const longer = new Uint8Array(buf.byteLength + 1);
    longer.set(new Uint8Array(buf));
    expect(deserialize(longer.buffer).ok).toBe(false);
  });
});
