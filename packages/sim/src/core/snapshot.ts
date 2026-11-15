// Snapshot de lo visible para el render, en un ArrayBuffer transferible (ADR 0003).
// v3 (LE), tamaño fijo para un mapa W×H: cabecera de 32 bytes · granja W·H×2 · mochila · trabajos · almacenes.
//   0 version u16 · 2 flags u16 (bit0 dormido, bit1 lluvia, bit2 noche) · 4 tick u32 · 8 x f32 · 12 y f32
//  16 coins u32 · 20 windDir u8 · 21 backpackCount u8 · 22 jobCount u8 · 23 storedCount u8
//  24 width u16 · 26 height u16 · 28 —
//  granja, por tile: crop u8 (índice + 1 en content.cropOrder; 0 = nada) · flags u8 (FARM_FLAG)
//  mochila, MAX_BACKPACK × entrada (store 0 · item u8 = índice + 1 en itemOrder · fresh u8 0–255 · — · qty u16)
//  trabajos, MAX_JOB_VIEWS × (station u8 · recipe u8 = índices + 1 · hoursLeft u16)
//  almacenes fijos, MAX_STORED × entrada (store u8 = índice + 1 en storeOrder · item · fresh · — · qty)
//  Ambas tablas van agregadas por (almacén, objeto).
import type { Content } from '@barbecho/content';
import { isNightAt, ticksPerHour } from './calendar';
import { farmTables } from '../systems/farm-tables';
import { processingTables } from '../systems/processing-tables';
import { storageTables } from '../systems/storage-tables';
import type { World } from '../world/world';

export const SNAPSHOT_VERSION = 3;
export const MAX_BACKPACK = 32;
export const MAX_JOB_VIEWS = 8;
/** Entradas (almacén, objeto) de los almacenes fijos: silo y bodega, agregadas por objeto. */
export const MAX_STORED = 32;
/** Mochila y almacenes: entradas de 6 bytes (store u8 · item u8 · fresh u8 · — · qty u16). */
const ENTRY = 6;
const HEADER = 32;

/**
 * Bits de flags por tile. stage: 0–2 creciendo por tercios, 3 = listo. thirsty/soggy: humedad bajo/sobre su banda.
 * withered: restos de un cultivo marchito. overripe: listo con la frescura en la planta bajo farm.overripeAt.
 */
export const FARM_FLAG = {
  stageMask: 0b11,
  tilled: 1 << 2,
  thirsty: 1 << 3,
  pile: 1 << 4,
  soggy: 1 << 5,
  withered: 1 << 6,
  overripe: 1 << 7,
} as const;
export const SNAP_FLAG = { sleeping: 1 << 0, raining: 1 << 1, night: 1 << 2 } as const;

export function snapshotBytes(width: number, height: number): number {
  return HEADER + width * height * 2 + (MAX_BACKPACK + MAX_STORED) * ENTRY + MAX_JOB_VIEWS * 4;
}

/** Frame plano que el lector rellena in place; se reutiliza, nunca se crea por tick. */
export type SnapshotFrame = {
  tick: number;
  playerX: number;
  playerY: number;
  coins: number;
  flags: number;
  windDir: number;
  readonly width: number;
  readonly height: number;
  readonly farmCrop: Uint8Array;
  readonly farmFlags: Uint8Array;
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
};

export function createFrame(width: number, height: number): SnapshotFrame {
  return {
    tick: 0,
    playerX: 0,
    playerY: 0,
    coins: 0,
    flags: 0,
    windDir: 0,
    width,
    height,
    farmCrop: new Uint8Array(width * height),
    farmFlags: new Uint8Array(width * height),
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
  };
}

export function copyFrame(from: SnapshotFrame, to: SnapshotFrame): void {
  to.tick = from.tick;
  to.playerX = from.playerX;
  to.playerY = from.playerY;
  to.coins = from.coins;
  to.flags = from.flags;
  to.windDir = from.windDir;
  to.farmCrop.set(from.farmCrop);
  to.farmFlags.set(from.farmFlags);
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
}

/** Índice + 1 en content.cropOrder / itemOrder por slot de los registros del World; se rellenan en cada escritura. */
const cropOrderOfSlot = new Uint8Array(256);
const itemOrderOfSlot = new Uint8Array(256);
const bandLoOfSlot = new Float32Array(256);
const bandHiOfSlot = new Float32Array(256);
const storeOrderOfSlot = new Uint8Array(256);

/**
 * Suma `qty` a la entrada (store, item) de una tabla agregada de entradas ENTRY y se queda con la
 * frescura más baja (lo que se estropea antes). Devuelve el nuevo número de entradas.
 */
function aggregate(
  view: DataView,
  start: number,
  max: number,
  count: number,
  store: number,
  item: number,
  fresh: number,
  qty: number,
): number {
  let at = start;
  let j = 0;
  for (; j < count; j++, at += ENTRY) if (view.getUint8(at) === store && view.getUint8(at + 1) === item) break;
  if (j === count) {
    if (count === max) return count;
    view.setUint8(at, store);
    view.setUint8(at + 1, item);
    view.setUint8(at + 2, fresh);
    view.setUint8(at + 3, 0);
    view.setUint16(at + 4, 0, true);
    count++;
  }
  view.setUint8(at + 2, Math.min(view.getUint8(at + 2), fresh));
  view.setUint16(at + 4, Math.min(0xffff, view.getUint16(at + 4, true) + qty), true);
  return count;
}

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

  const ft = farmTables(content);
  for (let s = 0; s < f.cropIds.length; s++) {
    const crop = ft.crops.get(f.cropIds[s] ?? '');
    cropOrderOfSlot[s + 1] = crop === undefined ? 0 : crop.order + 1;
    bandLoOfSlot[s + 1] = crop?.bandLo ?? 0;
    bandHiOfSlot[s + 1] = crop?.bandHi ?? 1;
  }
  let o = HEADER;
  for (let i = 0; i < n; i++, o += 2) {
    const slot = f.crop[i] ?? 0;
    const growth = f.growth[i] ?? 0;
    const tilled = f.tilled[i] ?? 0;
    let tileFlags = tilled === 1 ? FARM_FLAG.tilled : tilled === 2 ? FARM_FLAG.withered : 0;
    if (slot !== 0) {
      tileFlags |= growth >= 1 ? 3 : Math.min(2, Math.floor(growth * 3));
      const m = f.moisture[i] ?? 0;
      if (growth < 1 && m < (bandLoOfSlot[slot] ?? 0)) tileFlags |= FARM_FLAG.thirsty;
      if (growth < 1 && m > (bandHiOfSlot[slot] ?? 1)) tileFlags |= FARM_FLAG.soggy;
      if (2 - growth < content.farm.overripeAt) tileFlags |= FARM_FLAG.overripe;
    }
    view.setUint8(o, slot === 0 ? 0 : (cropOrderOfSlot[slot] ?? 0));
    view.setUint8(o + 1, tileFlags);
  }

  const s = world.storage;
  const st = storageTables(content);
  for (let k = 0; k < s.itemIds.length; k++) {
    const item = st.items.get(s.itemIds[k] ?? '');
    itemOrderOfSlot[k + 1] = item === undefined ? 0 : item.order + 1;
  }
  for (let k = 0; k < s.storeIds.length; k++) storeOrderOfSlot[k + 1] = st.storeOrder.indexOf(s.storeIds[k] ?? '') + 1;
  const carried = s.storeIds.indexOf(st.carried) + 1;
  const ground = s.storeIds.indexOf(st.ground) + 1;
  const bpStart = HEADER + n * 2;
  const jobStart = bpStart + MAX_BACKPACK * ENTRY;
  const storedStart = jobStart + MAX_JOB_VIEWS * 4;
  let count = 0;
  let stored = 0;
  for (let i = 0; i < s.count; i++) {
    const store = s.store[i] ?? 0;
    if (store === ground && ground !== 0) {
      const t = s.tile[i] ?? -1;
      if (t >= 0 && t < n) view.setUint8(HEADER + t * 2 + 1, view.getUint8(HEADER + t * 2 + 1) | FARM_FLAG.pile);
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
  for (let i = 0, o = HEADER; i < n; i++, o += 2) {
    out.farmCrop[i] = view.getUint8(o);
    out.farmFlags[i] = view.getUint8(o + 1);
  }
  const bpStart = HEADER + n * 2;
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
  return true;
}
