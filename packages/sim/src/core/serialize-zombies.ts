// Bloque zombies del guardado (v9+), little-endian:
// capacity u32 · seeded u8 · count u32 · freeTop u32 · lastHorde u32 (v10+)
// · por fila: x f32 · y f32 · vx f32 · vy f32 · state u8 · kind u8 · memX f32 · memY f32 · memT i32 · id i32
//   · memC i32 · timer i32 (v10+) · hold i32 (v14+) · calm i32 (v16+) · burn i32 · burnC i32 (v20+)
// v16–19: sin burn (carga a 0: ninguno arde).
// v14–15: sin calm (carga a 0: ninguno ignora al jugador).
// v10–13: sin hold (carga a 0: ninguno aturdido ni derribado).
// v9: sin lastHorde, memC ni timer (cargan a 0: ningún recuerdo con causa, ningún grito reciente).
// · gen u16×capacity · freeSlots i32×freeTop
// Se guardan ids, generaciones y huecos para que lo cargado sea idéntico a lo que había en memoria.
// La rejilla de vecinos es derivada (ZombieScratch): no se guarda.
import { createAgentTable } from '../world/agents';
import type { Zombies } from '../world/zombies';

const HEAD_V9 = 4 + 1 + 4 + 4;
const HEAD = HEAD_V9 + 4;
const PER_ROW_V9 = 4 * 4 + 1 + 1 + 4 * 2 + 4 + 4;
const PER_ROW_V10 = PER_ROW_V9 + 4 + 4;
const PER_ROW_V14 = PER_ROW_V10 + 4;
const PER_ROW_V16 = PER_ROW_V14 + 4;
const PER_ROW = PER_ROW_V16 + 8;
const SLOT_MASK = 0xffff;

export function zombiesBytes(z: Zombies): number {
  const t = z.agents;
  return HEAD + t.count * PER_ROW + t.capacity * 2 + t.freeTop * 4;
}

export function writeZombies(view: DataView, start: number, z: Zombies): number {
  const t = z.agents;
  let o = start;
  view.setUint32(o, t.capacity, true);
  view.setUint8(o + 4, z.seeded);
  view.setUint32(o + 5, t.count, true);
  view.setUint32(o + 9, t.freeTop, true);
  view.setUint32(o + 13, z.lastHorde, true);
  o += HEAD;
  for (let i = 0; i < t.count; i++, o += PER_ROW) {
    view.setFloat32(o, t.x[i] ?? 0, true);
    view.setFloat32(o + 4, t.y[i] ?? 0, true);
    view.setFloat32(o + 8, t.vx[i] ?? 0, true);
    view.setFloat32(o + 12, t.vy[i] ?? 0, true);
    view.setUint8(o + 16, t.state[i] ?? 0);
    view.setUint8(o + 17, t.kind[i] ?? 0);
    view.setFloat32(o + 18, t.memX[i] ?? 0, true);
    view.setFloat32(o + 22, t.memY[i] ?? 0, true);
    view.setInt32(o + 26, t.memT[i] ?? 0, true);
    view.setInt32(o + 30, t.indexToId[i] ?? -1, true);
    view.setInt32(o + 34, t.memC[i] ?? 0, true);
    view.setInt32(o + 38, t.timer[i] ?? 0, true);
    view.setInt32(o + 42, t.hold[i] ?? 0, true);
    view.setInt32(o + 46, t.calm[i] ?? 0, true);
    view.setInt32(o + 50, t.burn[i] ?? 0, true);
    view.setInt32(o + 54, t.burnC[i] ?? 0, true);
  }
  for (let s = 0; s < t.capacity; s++, o += 2) view.setUint16(o, t.gen[s] ?? 0, true);
  for (let k = 0; k < t.freeTop; k++, o += 4) view.setInt32(o, t.freeSlots[k] ?? 0, true);
  return o;
}

export function readZombies(view: DataView, start: number, version: number): { zombies: Zombies; next: number } {
  const v10 = version >= 10;
  const v14 = version >= 14;
  const v16 = version >= 16;
  const v20 = version >= 20;
  const perRow = v20 ? PER_ROW : v16 ? PER_ROW_V16 : v14 ? PER_ROW_V14 : v10 ? PER_ROW_V10 : PER_ROW_V9;
  let o = start;
  const capacity = view.getUint32(o, true);
  const seeded = view.getUint8(o + 4);
  const count = view.getUint32(o + 5, true);
  const freeTop = view.getUint32(o + 9, true);
  const lastHorde = v10 ? view.getUint32(o + 13, true) : 0;
  o += v10 ? HEAD : HEAD_V9;
  if (count > capacity || freeTop + count !== capacity) throw new RangeError('tabla de zombies incoherente');
  const t = createAgentTable(capacity);
  for (let i = 0; i < count; i++, o += perRow) {
    t.x[i] = view.getFloat32(o, true);
    t.y[i] = view.getFloat32(o + 4, true);
    t.vx[i] = view.getFloat32(o + 8, true);
    t.vy[i] = view.getFloat32(o + 12, true);
    t.state[i] = view.getUint8(o + 16);
    t.kind[i] = view.getUint8(o + 17);
    t.memX[i] = view.getFloat32(o + 18, true);
    t.memY[i] = view.getFloat32(o + 22, true);
    t.memT[i] = view.getInt32(o + 26, true);
    const id = view.getInt32(o + 30, true);
    if (id < 0 || (id & SLOT_MASK) >= capacity) throw new RangeError('id de zombie fuera de rango');
    t.indexToId[i] = id;
    t.slotToIndex[id & SLOT_MASK] = i;
    if (v10) {
      t.memC[i] = view.getInt32(o + 34, true);
      t.timer[i] = view.getInt32(o + 38, true);
    }
    if (v14) t.hold[i] = view.getInt32(o + 42, true);
    if (v16) t.calm[i] = view.getInt32(o + 46, true);
    if (v20) {
      t.burn[i] = view.getInt32(o + 50, true);
      t.burnC[i] = view.getInt32(o + 54, true);
    }
  }
  t.count = count;
  for (let s = 0; s < capacity; s++, o += 2) t.gen[s] = view.getUint16(o, true);
  for (let k = 0; k < freeTop; k++, o += 4) t.freeSlots[k] = view.getInt32(o, true);
  t.freeTop = freeTop;
  return { zombies: { agents: t, seeded, lastHorde }, next: o };
}
