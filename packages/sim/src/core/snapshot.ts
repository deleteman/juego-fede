// Snapshot de lo visible para el render, en un ArrayBuffer transferible (ADR 0003).
// v10 (LE), tamaño fijo para un mapa W×H: cabecera de 32 bytes · granja W·H×5 · mochila · trabajos · almacenes · agentes
// · proyectiles · luces.
//   0 version u16 · 2 flags u16 (bit0 dormido, bit1 lluvia, bit2 noche) · 4 tick u32 · 8 x f32 · 12 y f32
//  16 coins u32 · 20 windDir u8 · 21 backpackCount u8 · 22 jobCount u8 · 23 storedCount u8
//  24 width u16 · 26 height u16 · 28 playerFlags u8 (PLAYER_FLAG) · 29 stamina u8 (/ max × 255)
//  30 exposure u8 (× 255) · 31 grabTaps u8 (toques dados en el agarrón en curso)
//  granja, por tile: crop u8 (índice + 1 en cropOrder; 0 = nada; NODE_CROP = nodo) · flags u8 (FARM_FLAG) · ground u8 (GROUND_FLAG)
//    · moisture u8 (humedad del suelo × 255) · puddle u8 (0 = sin charco; si no, profundidad / maxDepth × 255, ≥ 1)
//  mochila, MAX_BACKPACK × entrada (store 0 · item u8 = índice + 1 en itemOrder · fresh u8 0–255 · — · qty u16)
//  trabajos, MAX_JOB_VIEWS × (station u8 · recipe u8 = índices + 1 · hoursLeft u16)
//  almacenes fijos, MAX_STORED × entrada (store u8 = índice + 1 en storeOrder · item · fresh · — · qty)
//  Ambas tablas van agregadas por (almacén, objeto). Agentes: ver snapshot-agents.ts; proyectiles: snapshot-projectiles.ts;
//  luces: snapshot-lights.ts.
import type { Content } from '@barbecho/content';
import { isNightAt, ticksPerHour } from './calendar';
import { aggregate, ENTRY } from './snapshot-entries';
import { FARM_FLAG, FARM_TILE_BYTES as TILE, readFarm, writeFarm } from './snapshot-farm';
import { readPlayer, writePlayer } from './snapshot-player';
import {
  AGENTS_BYTES,
  copyAgentView,
  createAgentView,
  readAgents,
  writeAgents,
  type AgentView,
} from './snapshot-agents';
import {
  copyProjectileView,
  createProjectileView,
  PROJECTILES_BYTES,
  readProjectiles,
  writeProjectiles,
  type ProjectileView,
} from './snapshot-projectiles';
import {
  copyLightView,
  createLightView,
  LIGHTS_BYTES,
  readLights,
  writeLights,
  type LightView,
} from './snapshot-lights';
import { processingTables } from '../systems/processing-tables';
import { storageTables } from '../systems/storage-tables';
import type { World } from '../world/world';

export const SNAPSHOT_VERSION = 10;
export const MAX_BACKPACK = 32;
export const MAX_JOB_VIEWS = 8;
/** Entradas (almacén, objeto) de los almacenes fijos: silo y bodega, agregadas por objeto. */
export const MAX_STORED = 32;
const HEADER = 32;

export const SNAP_FLAG = { sleeping: 1 << 0, raining: 1 << 1, night: 1 << 2 } as const;
export { PLAYER_FLAG } from './snapshot-player';
export { FARM_FLAG, GROUND_FLAG, NODE_CROP } from './snapshot-farm';

export function snapshotBytes(width: number, height: number): number {
  return (
    HEADER +
    width * height * TILE +
    (MAX_BACKPACK + MAX_STORED) * ENTRY +
    MAX_JOB_VIEWS * 4 +
    AGENTS_BYTES +
    PROJECTILES_BYTES +
    LIGHTS_BYTES
  );
}

/** Frame plano que el lector rellena in place; se reutiliza, nunca se crea por tick. */
export type SnapshotFrame = {
  tick: number;
  playerX: number;
  playerY: number;
  coins: number;
  flags: number;
  windDir: number;
  /** PLAYER_FLAG. */
  playerFlags: number;
  /** Resistencia, 0–255 sobre combat.stamina.max. */
  stamina: number;
  /** Exposición, 0–255. */
  exposure: number;
  /** Toques dados en el agarrón en curso. */
  grabTaps: number;
  readonly width: number;
  readonly height: number;
  readonly farmCrop: Uint8Array;
  readonly farmFlags: Uint8Array;
  /** GROUND_FLAG por tile. */
  readonly ground: Uint8Array;
  /** Humedad del suelo por tile, 0–255. */
  readonly moisture: Uint8Array;
  /** Charco por tile: 0 = no hay; si no, profundidad relativa a farm.puddle.maxDepth, 1–255. */
  readonly puddle: Uint8Array;
  backpackCount: number;
  readonly bpItem: Uint8Array;
  readonly bpFresh: Uint8Array;
  readonly bpQty: Uint16Array;
  jobCount: number;
  readonly jobStation: Uint8Array;
  readonly jobRecipe: Uint8Array;
  readonly jobHours: Uint16Array;
  storedCount: number;
  /** Índice + 1 en storeOrder (ids de content.stores ordenados). */
  readonly stStore: Uint8Array;
  readonly stItem: Uint8Array;
  readonly stFresh: Uint8Array;
  readonly stQty: Uint16Array;
  /** Zombies de la región activa. */
  readonly agents: AgentView;
  /** Piedras y petardos en vuelo. */
  readonly projectiles: ProjectileView;
  /** Fuentes de luz de la sim (fuego), en tiles. */
  readonly lights: LightView;
};

export function createFrame(width: number, height: number): SnapshotFrame {
  return {
    tick: 0,
    playerX: 0,
    playerY: 0,
    coins: 0,
    flags: 0,
    windDir: 0,
    playerFlags: 0,
    stamina: 0,
    exposure: 0,
    grabTaps: 0,
    width,
    height,
    farmCrop: new Uint8Array(width * height),
    farmFlags: new Uint8Array(width * height),
    ground: new Uint8Array(width * height),
    moisture: new Uint8Array(width * height),
    puddle: new Uint8Array(width * height),
    backpackCount: 0,
    bpItem: new Uint8Array(MAX_BACKPACK),
    bpFresh: new Uint8Array(MAX_BACKPACK),
    bpQty: new Uint16Array(MAX_BACKPACK),
    jobCount: 0,
    jobStation: new Uint8Array(MAX_JOB_VIEWS),
    jobRecipe: new Uint8Array(MAX_JOB_VIEWS),
    jobHours: new Uint16Array(MAX_JOB_VIEWS),
    storedCount: 0,
    stStore: new Uint8Array(MAX_STORED),
    stItem: new Uint8Array(MAX_STORED),
    stFresh: new Uint8Array(MAX_STORED),
    stQty: new Uint16Array(MAX_STORED),
    agents: createAgentView(),
    projectiles: createProjectileView(),
    lights: createLightView(),
  };
}

export function copyFrame(from: SnapshotFrame, to: SnapshotFrame): void {
  to.tick = from.tick;
  to.playerX = from.playerX;
  to.playerY = from.playerY;
  to.coins = from.coins;
  to.flags = from.flags;
  to.windDir = from.windDir;
  to.playerFlags = from.playerFlags;
  to.stamina = from.stamina;
  to.exposure = from.exposure;
  to.grabTaps = from.grabTaps;
  to.farmCrop.set(from.farmCrop);
  to.farmFlags.set(from.farmFlags);
  to.ground.set(from.ground);
  to.moisture.set(from.moisture);
  to.puddle.set(from.puddle);
  to.backpackCount = from.backpackCount;
  to.bpItem.set(from.bpItem);
  to.bpFresh.set(from.bpFresh);
  to.bpQty.set(from.bpQty);
  to.jobCount = from.jobCount;
  to.jobStation.set(from.jobStation);
  to.jobRecipe.set(from.jobRecipe);
  to.jobHours.set(from.jobHours);
  to.storedCount = from.storedCount;
  to.stStore.set(from.stStore);
  to.stItem.set(from.stItem);
  to.stFresh.set(from.stFresh);
  to.stQty.set(from.stQty);
  copyAgentView(from.agents, to.agents);
  copyProjectileView(from.projectiles, to.projectiles);
  copyLightView(from.lights, to.lights);
}

/** Índice + 1 en itemOrder / storeOrder por slot de los registros del World; se rellenan en cada escritura. */
const itemOrderOfSlot = new Uint8Array(256);
const storeOrderOfSlot = new Uint8Array(256);

/** Escribe el snapshot en `out` sin reservar memoria. */
export function writeSnapshot(world: World, content: Content, out: ArrayBuffer): void {
  const f = world.farm;
  const n = f.width * f.height;
  if (out.byteLength < snapshotBytes(f.width, f.height)) throw new Error('buffer de snapshot demasiado pequeño');
  const view = new DataView(out);
  const p = world.player;
  const flags =
    (p.sleeping === 1 ? SNAP_FLAG.sleeping : 0) |
    (world.weather.precip !== 0 ? SNAP_FLAG.raining : 0) |
    (isNightAt(world.tick, content.config) ? SNAP_FLAG.night : 0);
  view.setUint16(0, SNAPSHOT_VERSION, true);
  view.setUint16(2, flags, true);
  view.setUint32(4, world.tick, true);
  view.setFloat32(8, p.x, true);
  view.setFloat32(12, p.y, true);
  view.setUint32(16, p.coins, true);
  view.setUint8(20, world.weather.windDir);
  view.setUint16(24, f.width, true);
  view.setUint16(26, f.height, true);
  writePlayer(view, world, content);
  writeFarm(view, HEADER, world, content);

  const s = world.storage;
  const st = storageTables(content);
  for (let k = 0; k < s.itemIds.length; k++) {
    const item = st.items.get(s.itemIds[k] ?? '');
    itemOrderOfSlot[k + 1] = item === undefined ? 0 : item.order + 1;
  }
  for (let k = 0; k < s.storeIds.length; k++) storeOrderOfSlot[k + 1] = st.storeOrder.indexOf(s.storeIds[k] ?? '') + 1;
  const carried = s.storeIds.indexOf(st.carried) + 1;
  const ground = s.storeIds.indexOf(st.ground) + 1;
  const bpStart = HEADER + n * TILE;
  const jobStart = bpStart + MAX_BACKPACK * ENTRY;
  const storedStart = jobStart + MAX_JOB_VIEWS * 4;
  let count = 0;
  let stored = 0;
  for (let i = 0; i < s.count; i++) {
    const store = s.store[i] ?? 0;
    if (store === ground && ground !== 0) {
      const t = s.tile[i] ?? -1;
      if (t >= 0 && t < n) view.setUint8(HEADER + t * TILE + 1, view.getUint8(HEADER + t * TILE + 1) | FARM_FLAG.pile);
      continue;
    }
    const item = itemOrderOfSlot[s.item[i] ?? 0] ?? 0;
    const fresh = Math.round((s.freshness[i] ?? 0) * 255);
    const qty = s.qty[i] ?? 0;
    // Agregado por objeto: suma unidades y se queda con la frescura más baja (lo que se estropea antes).
    if (store === carried && carried !== 0) count = aggregate(view, bpStart, MAX_BACKPACK, count, 0, item, fresh, qty);
    else stored = aggregate(view, storedStart, MAX_STORED, stored, storeOrderOfSlot[store] ?? 0, item, fresh, qty);
  }
  view.setUint8(21, count);
  view.setUint8(23, stored);

  const pr = world.processing;
  const pt = processingTables(content);
  const hour = ticksPerHour(content.config.ticksPerDay);
  const jobs = Math.min(pr.count, MAX_JOB_VIEWS);
  for (let i = 0; i < jobs; i++) {
    const at = jobStart + i * 4;
    view.setUint8(at, pt.stationOrder.indexOf(pr.stationIds[(pr.station[i] ?? 0) - 1] ?? '') + 1);
    view.setUint8(at + 1, pt.recipeOrder.indexOf(pr.recipeIds[(pr.recipe[i] ?? 0) - 1] ?? '') + 1);
    view.setUint16(at + 2, Math.max(0, Math.ceil(((pr.doneTick[i] ?? 0) - world.tick) / hour)), true);
  }
  view.setUint8(22, jobs);
  writeAgents(view, storedStart + MAX_STORED * ENTRY, world);
  writeProjectiles(view, storedStart + MAX_STORED * ENTRY + AGENTS_BYTES, world);
  writeLights(view, storedStart + MAX_STORED * ENTRY + AGENTS_BYTES + PROJECTILES_BYTES, world);
}

/** Lee `buf` sobre `out`; false si la versión o el tamaño del mapa no coinciden (cliente y worker desfasados). */
export function readSnapshot(buf: ArrayBuffer, out: SnapshotFrame): boolean {
  if (buf.byteLength < HEADER) return false;
  const view = new DataView(buf);
  if (view.getUint16(0, true) !== SNAPSHOT_VERSION) return false;
  if (view.getUint16(24, true) !== out.width || view.getUint16(26, true) !== out.height) return false;
  const n = out.width * out.height;
  if (buf.byteLength < snapshotBytes(out.width, out.height)) return false;
  out.flags = view.getUint16(2, true);
  out.tick = view.getUint32(4, true);
  out.playerX = view.getFloat32(8, true);
  out.playerY = view.getFloat32(12, true);
  out.coins = view.getUint32(16, true);
  out.windDir = view.getUint8(20);
  readPlayer(view, out);
  readFarm(view, HEADER, n, out);
  const bpStart = HEADER + n * TILE;
  out.backpackCount = view.getUint8(21);
  for (let j = 0; j < out.backpackCount; j++) {
    const at = bpStart + j * ENTRY;
    out.bpItem[j] = view.getUint8(at + 1);
    out.bpFresh[j] = view.getUint8(at + 2);
    out.bpQty[j] = view.getUint16(at + 4, true);
  }
  const jobStart = bpStart + MAX_BACKPACK * ENTRY;
  out.jobCount = view.getUint8(22);
  for (let j = 0; j < out.jobCount; j++) {
    out.jobStation[j] = view.getUint8(jobStart + j * 4);
    out.jobRecipe[j] = view.getUint8(jobStart + j * 4 + 1);
    out.jobHours[j] = view.getUint16(jobStart + j * 4 + 2, true);
  }
  const storedStart = jobStart + MAX_JOB_VIEWS * 4;
  out.storedCount = view.getUint8(23);
  for (let j = 0; j < out.storedCount; j++) {
    const at = storedStart + j * ENTRY;
    out.stStore[j] = view.getUint8(at);
    out.stItem[j] = view.getUint8(at + 1);
    out.stFresh[j] = view.getUint8(at + 2);
    out.stQty[j] = view.getUint16(at + 4, true);
  }
  readAgents(view, storedStart + MAX_STORED * ENTRY, out.agents);
  readProjectiles(view, storedStart + MAX_STORED * ENTRY + AGENTS_BYTES, out.projectiles);
  readLights(view, storedStart + MAX_STORED * ENTRY + AGENTS_BYTES + PROJECTILES_BYTES, out.lights);
  return true;
}
