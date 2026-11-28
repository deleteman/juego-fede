// Tabla de granja del snapshot: W·H × 6 bytes desde `start` (ver el formato en snapshot.ts).
import type { Content } from '@barbecho/content';
import { farmTables } from '../systems/farm-tables';
import type { World } from '../world/world';
import { treeLayers } from '../world/trees';

/** Valor de crop en el snapshot para un nodo de micelio (un nodo nunca tiene cultivo: content admite ≤ 254). */
export const NODE_CROP = 0xff;
/** Bytes por tile en la tabla de granja. */
export const FARM_TILE_BYTES = 6;
const TILE = FARM_TILE_BYTES;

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
/** Bits del byte de suelo por tile: lo que el fuego y la cal dejan en la casilla. */
/** felled = tile que ocupaba un árbol talado (base o copa): game quita ahí el árbol del mapa. */
export const GROUND_FLAG = { burning: 1 << 0, ash: 1 << 1, limed: 1 << 2, felled: 1 << 3 } as const;

/** Lo que rellena `readFarm`; los arrays viven en el SnapshotFrame. */
export type FarmView = {
  readonly farmCrop: Uint8Array;
  readonly farmFlags: Uint8Array;
  readonly ground: Uint8Array;
  readonly moisture: Uint8Array;
  readonly puddle: Uint8Array;
  readonly corpses: Uint8Array;
};

/** Índice + 1 en content.cropOrder y banda de humedad por slot del World; se rellenan en cada escritura. */
const cropOrderOfSlot = new Uint8Array(256);
const bandLoOfSlot = new Float32Array(256);
const bandHiOfSlot = new Float32Array(256);

export function writeFarm(view: DataView, start: number, world: World, content: Content): void {
  const f = world.farm;
  const n = f.width * f.height;
  const ft = farmTables(content);
  for (let s = 0; s < f.cropIds.length; s++) {
    const crop = ft.crops.get(f.cropIds[s] ?? '');
    cropOrderOfSlot[s + 1] = crop === undefined ? 0 : crop.order + 1;
    bandLoOfSlot[s + 1] = crop?.bandLo ?? 0;
    bandHiOfSlot[s + 1] = crop?.bandHi ?? 1;
  }
  const fire = world.fire;
  const lime = world.mycelium.lime;
  const cleared = treeLayers(world.trees, content).cleared;
  const pile = world.corpses.pile;
  const { minDepth, maxDepth } = content.farm.puddle;
  let o = start;
  for (let i = 0; i < n; i++, o += TILE) {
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
    const burning = (fire.left[i] ?? 0) !== 0 ? GROUND_FLAG.burning : 0;
    const felled = cleared[i] === 1 ? GROUND_FLAG.felled : 0;
    view.setUint8(o + 2, burning | felled | (fire.ash[i] ? GROUND_FLAG.ash : 0) | (lime[i] ? GROUND_FLAG.limed : 0));
    view.setUint8(o + 3, Math.round((f.moisture[i] ?? 0) * 255));
    const depth = f.puddle[i] ?? 0;
    view.setUint8(o + 4, depth >= minDepth ? Math.max(1, Math.min(255, Math.round((depth / maxDepth) * 255))) : 0);
    view.setUint8(o + 5, pile[i] ?? 0);
  }
  const my = world.mycelium;
  for (let k = 0; k < my.nodeCount; k++) {
    const t = my.nodeTile[k] ?? 0;
    if (t < n) view.setUint8(start + t * TILE, NODE_CROP);
  }
}

export function readFarm(view: DataView, start: number, n: number, out: FarmView): void {
  for (let i = 0, o = start; i < n; i++, o += TILE) {
    out.farmCrop[i] = view.getUint8(o);
    out.farmFlags[i] = view.getUint8(o + 1);
    out.ground[i] = view.getUint8(o + 2);
    out.moisture[i] = view.getUint8(o + 3);
    out.puddle[i] = view.getUint8(o + 4);
    out.corpses[i] = view.getUint8(o + 5);
  }
}
