// Guardado binario little-endian con versión (ADR 0002).
// v25: como v24; el tipo de componente se corre un puesto desde el foco (ver serialize-traps.ts).
// v24: v23 con el bloque corpses tras traps (ver serialize-corpses.ts).
// v23: v22 con el bloque traps tras sites (ver serialize-traps.ts).
// v22: v21 con el hogar por solar en el bloque sites (ver serialize-sites.ts).
// v21: v20 con el bloque sites tras trees (ver serialize-sites.ts).
// v20: v19 con burn y burnC por fila de zombie (ver serialize-zombies.ts).
// v19: v18 con el bloque trees tras projectiles (ver serialize-trees.ts).
// v18: igual que v17, pero las labores de tile (till…ignite) de la cola llevan la herramienta al final (str).
// v17: v16 con el bloque projectiles tras body (ver serialize-projectiles.ts).
// v16: magic u32 · version u16 · seed u32 · tick u32 · nextEventId u32
//     · player (x, y, intentX, intentY) 4×f64
//     · weather (precip u8 · windDir u8 · seasonEvent u32)
//     · farm (ver serialize-farm.ts) · storage (ver serialize-storage.ts)
//     · processing (ver serialize-processing.ts) · life (coins u32 · sleeping u8)
//     · fields (ver serialize-fields.ts) · zombies (ver serialize-zombies.ts)
//     · mycelium (ver serialize-mycelium.ts) · fire (ver serialize-fire.ts) · water (ver serialize-water.ts)
//     · combat · body (ver serialize-player.ts)
//     · rngCount u16 · [nameLen u8 · name ascii · 4×u32]* (ordenado por nombre)
//     · cmdCount u32 · [opcode u8 · payload]*
// v15: igual que v16 sin el bloque body (carga libre, sano y sin exposición).
// v14: igual que v15 con el bloque combat sin el esquive (carga sin esquive en curso).
// v13: igual que v14 sin el bloque combat ni el hold de los zombies (carga sin aliento: se recupera en segundos).
// v12: igual que v13 sin el bloque water (carga sin charcos y sin la lluvia como causa).
// v11: igual que v12 sin el bloque fire ni la cal del micelio (carga sin fuego ni cal).
// v10: igual que v11 sin el bloque mycelium (carga 0×0; createCtx lo crea desde el terreno, sin nodos).
// v9: igual que v10 con el bloque zombies sin causas, relojes ni última horda (ver serialize-zombies.ts).
// v8: igual que v9 sin el bloque zombies (carga sin zombies ni población sembrada; aparecen en el primer tick).
// v7: igual que v8 sin el bloque fields (carga con campos 0×0; createCtx los crea vacíos).
// v6: igual que v7 sin el bloque life (0 monedas, despierto).
// v5: igual que v6 sin el bloque processing (carga sin trabajos en curso).
// v4: igual que v5 sin el bloque storage (carga con 0 pilas; createCtx da la capacidad de content).
// v3: igual que v4 sin el bloque farm (carga con granja 0×0; createCtx la crea con el terreno de content).
// v2: igual que v3 sin el bloque weather (migra seco, viento del norte, sin season.start).
// v1: igual que v2 sin el bloque player (el jugador aún no existía).
import { emptyFarm } from '../world/farm';
import { emptyFields } from '../world/fields';
import { emptyFire } from '../world/fire';
import { emptyMycelium } from '../world/mycelium';
import { createProcessing } from '../world/processing';
import { emptyProjectiles } from '../world/projectiles';
import { emptySites } from '../world/sites';
import { emptyTrees } from '../world/trees';
import { emptyStorage } from '../world/storage';
import { emptyZombies } from '../world/zombies';
import { createPlayer, createWeather, NO_EVENT, type Weather, type World } from '../world/world';
import { commandPayloadSize, readCommand, writeCommand, type Command } from './commands';
import { asciiBytes, type RngStates } from './rng';
import { farmBytes, readFarm, writeFarm } from './serialize-farm';
import { fieldsBytes, readFields, writeFields } from './serialize-fields';
import { fireBytes, readFire, writeFire } from './serialize-fire';
import { myceliumBytes, readMycelium, writeMycelium } from './serialize-mycelium';
import { processingBytes, readProcessing, writeProcessing } from './serialize-processing';
import { projectilesBytes, readProjectiles, writeProjectiles } from './serialize-projectiles';
import { readStorage, storageBytes, writeStorage } from './serialize-storage';
import { readSites, sitesBytes, writeSites } from './serialize-sites';
import { readTrees, treesBytes, writeTrees } from './serialize-trees';
import { readTraps, trapsBytes, writeTraps } from './serialize-traps';
import { emptyTraps } from '../world/traps';
import { corpsesBytes, readCorpses, writeCorpses } from './serialize-corpses';
import { emptyCorpses } from '../world/corpses';
import { readWater, waterBytes, writeWater } from './serialize-water';
import {
  BODY_BYTES,
  COMBAT_BYTES,
  PLAYER_BYTES,
  readBody as readBodyBlock,
  readCombat,
  readPlayer,
  writeBody,
  writeCombat,
  writePlayer,
} from './serialize-player';
import { readZombies, writeZombies, zombiesBytes } from './serialize-zombies';

export { BODY_BYTES, COMBAT_BYTES };

export const SCHEMA_VERSION = 25;
const LIFE_BYTES = 5;
const WEATHER_BYTES = 6;
const MAGIC = 0x43425242; // "BRBC" en little-endian
const HEADER = 6;

export type DeserializeResult = { ok: true; world: World } | { ok: false; reason: string };

export function serialize(world: World): ArrayBuffer {
  const names = [...world.rng.keys()].sort();
  const encoded = names.map(asciiBytes);
  let size =
    HEADER +
    12 +
    PLAYER_BYTES +
    WEATHER_BYTES +
    farmBytes(world.farm) +
    storageBytes(world.storage) +
    processingBytes(world.processing) +
    LIFE_BYTES +
    fieldsBytes(world.fields) +
    zombiesBytes(world.zombies) +
    myceliumBytes(world.mycelium) +
    fireBytes(world.fire) +
    waterBytes(world.farm) +
    COMBAT_BYTES +
    BODY_BYTES +
    projectilesBytes(world.projectiles) +
    treesBytes(world.trees) +
    sitesBytes(world.sites) +
    trapsBytes(world.traps) +
    corpsesBytes(world.corpses) +
    2 +
    4;
  for (const bytes of encoded) {
    if (bytes.length > 255) throw new Error('nombre de secuencia de más de 255 bytes');
    size += 1 + bytes.length + 16;
  }
  for (const command of world.commands) size += 1 + commandPayloadSize(command);

  const buf = new ArrayBuffer(size);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);
  view.setUint32(0, MAGIC, true);
  view.setUint16(4, SCHEMA_VERSION, true);
  let o = HEADER;
  view.setUint32(o, world.seed, true);
  view.setUint32(o + 4, world.tick, true);
  view.setUint32(o + 8, world.nextEventId, true);
  o += 12;
  const p = world.player;
  o = writePlayer(view, o, p);
  const w = world.weather;
  view.setUint8(o, w.precip);
  view.setUint8(o + 1, w.windDir);
  view.setUint32(o + 2, w.seasonEvent, true);
  o += WEATHER_BYTES;
  o = writeFarm(view, o, world.farm);
  o = writeStorage(view, o, world.storage);
  o = writeProcessing(view, o, world.processing);
  view.setUint32(o, p.coins, true);
  view.setUint8(o + 4, p.sleeping);
  o += LIFE_BYTES;
  o = writeFields(view, o, world.fields);
  o = writeZombies(view, o, world.zombies);
  o = writeMycelium(view, o, world.mycelium);
  o = writeFire(view, o, world.fire);
  o = writeWater(view, o, world.farm, world.weather);
  o = writeCombat(view, o, p);
  o = writeBody(view, o, p);
  o = writeProjectiles(view, o, world.projectiles);
  o = writeTrees(view, o, world.trees);
  o = writeSites(view, o, world.sites);
  o = writeTraps(view, o, world.traps);
  o = writeCorpses(view, o, world.corpses);
  view.setUint16(o, names.length, true);
  o += 2;
  for (let i = 0; i < names.length; i++) {
    const bytes = encoded[i] ?? new Uint8Array(0);
    const state = world.rng.get(names[i] ?? '') ?? new Uint32Array(4);
    view.setUint8(o++, bytes.length);
    u8.set(bytes, o);
    o += bytes.length;
    for (let w = 0; w < 4; w++, o += 4) view.setUint32(o, state[w] ?? 0, true);
  }
  view.setUint32(o, world.commands.length, true);
  o += 4;
  for (const command of world.commands) o = writeCommand(view, o, command);
  return buf;
}

type Read<T> = { ok: true; value: T; next: number } | { ok: false; reason: string };

function readStreams(view: DataView, start: number): { value: RngStates; next: number } {
  let o = start;
  const count = view.getUint16(o, true);
  o += 2;
  const rng: RngStates = new Map();
  for (let i = 0; i < count; i++) {
    const len = view.getUint8(o++);
    let name = '';
    for (let c = 0; c < len; c++) name += String.fromCharCode(view.getUint8(o++));
    const state = new Uint32Array(4);
    for (let w = 0; w < 4; w++, o += 4) state[w] = view.getUint32(o, true);
    rng.set(name, state);
  }
  return { value: rng, next: o };
}

function readCommands(view: DataView, start: number, version: number): Read<Command[]> {
  let o = start;
  const count = view.getUint32(o, true);
  o += 4;
  const commands: Command[] = [];
  for (let i = 0; i < count; i++) {
    const read = readCommand(view, o, version);
    if (read === null) return { ok: false, reason: `opcode de comando desconocido: ${view.getUint8(o)}` };
    commands.push(read.command);
    o = read.next;
  }
  return { ok: true, value: commands, next: o };
}

function readWeather(view: DataView, o: number): Weather {
  return {
    precip: view.getUint8(o),
    windDir: view.getUint8(o + 1),
    seasonEvent: view.getUint32(o + 2, true),
    rainEvent: NO_EVENT, // v13+: lo pisa el bloque water
  };
}

/** Cuerpo común; las versiones antiguas migran los bloques que no tenían con sus valores por defecto. */
function readBody(view: DataView, version: number): DeserializeResult {
  const withPlayer = version >= 2;
  const withWeather = version >= 3;
  let o = HEADER;
  const seed = view.getUint32(o, true);
  const tick = view.getUint32(o + 4, true);
  const nextEventId = view.getUint32(o + 8, true);
  o += 12;
  let player = createPlayer();
  if (withPlayer) {
    player = readPlayer(view, o);
    o += PLAYER_BYTES;
  }
  let weather = createWeather();
  if (withWeather) {
    weather = readWeather(view, o);
    o += WEATHER_BYTES;
  }
  let farm = emptyFarm(0, 0);
  if (version >= 4) {
    const read = readFarm(view, o);
    farm = read.farm;
    o = read.next;
  }
  let storage = emptyStorage(0);
  if (version >= 5) {
    const read = readStorage(view, o);
    storage = read.storage;
    o = read.next;
  }
  let processing = createProcessing();
  if (version >= 6) {
    const read = readProcessing(view, o);
    processing = read.processing;
    o = read.next;
  }
  if (version >= 7) {
    player.coins = view.getUint32(o, true);
    player.sleeping = view.getUint8(o + 4);
    o += LIFE_BYTES;
  }
  let fields = emptyFields(0, 0, 0, 0, 0);
  if (version >= 8) {
    const read = readFields(view, o);
    fields = read.fields;
    o = read.next;
  }
  let zombies = emptyZombies();
  if (version >= 9) {
    const read = readZombies(view, o, version);
    zombies = read.zombies;
    o = read.next;
  }
  let mycelium = emptyMycelium(0, 0, 0);
  if (version >= 11) {
    const read = readMycelium(view, o, version);
    mycelium = read.mycelium;
    o = read.next;
  }
  let fire = emptyFire(0, 0, 0);
  if (version >= 12) {
    const read = readFire(view, o);
    fire = read.fire;
    o = read.next;
  }
  if (version >= 13) o = readWater(view, o, farm, weather);
  if (version >= 14) o = readCombat(view, o, player, version);
  if (version >= 16) o = readBodyBlock(view, o, player);
  let projectiles = emptyProjectiles(0);
  if (version >= 17) {
    const read = readProjectiles(view, o);
    projectiles = read.projectiles;
    o = read.next;
  }
  let trees = emptyTrees(0, 0);
  if (version >= 19) {
    const read = readTrees(view, o);
    trees = read.trees;
    o = read.next;
  }
  let sites = emptySites(0);
  if (version >= 21) {
    const read = readSites(view, o, version);
    sites = read.sites;
    o = read.next;
  }
  let traps = emptyTraps(1, 1);
  if (version >= 23) {
    const read = readTraps(view, o, version);
    traps = read.traps;
    o = read.next;
  }
  let corpses = emptyCorpses(0, 0);
  if (version >= 24) {
    const read = readCorpses(view, o);
    corpses = read.corpses;
    o = read.next;
  }
  const rng = readStreams(view, o);
  const commands = readCommands(view, rng.next, version);
  if (!commands.ok) return commands;
  if (commands.next !== view.byteLength) return { ok: false, reason: 'bytes sobrantes tras el guardado' };
  return {
    ok: true,
    world: {
      seed,
      tick,
      nextEventId,
      player,
      weather,
      farm,
      storage,
      processing,
      fields,
      zombies,
      mycelium,
      fire,
      projectiles,
      trees,
      sites,
      traps,
      corpses,
      rng: rng.value,
      commands: commands.value,
    },
  };
}

/** Un lector por versión; todos devuelven el World actual. */
const READERS: Readonly<Record<number, (view: DataView) => DeserializeResult>> = Object.fromEntries(
  Array.from({ length: SCHEMA_VERSION }, (_, i) => [i + 1, (view: DataView) => readBody(view, i + 1)]),
);

export function deserialize(buf: ArrayBuffer): DeserializeResult {
  const view = new DataView(buf);
  if (view.byteLength < HEADER) return { ok: false, reason: 'guardado truncado' };
  if (view.getUint32(0, true) !== MAGIC) return { ok: false, reason: 'no es un guardado de Barbecho' };
  const version = view.getUint16(4, true);
  const reader = READERS[version];
  if (reader === undefined) return { ok: false, reason: `versión de guardado desconocida: ${version}` };
  try {
    return reader(view);
  } catch (e) {
    // DataView lanza RangeError al leer fuera del buffer.
    if (e instanceof RangeError) return { ok: false, reason: 'guardado truncado' };
    throw e;
  }
}
