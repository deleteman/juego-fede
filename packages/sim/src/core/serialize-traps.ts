// Bloque traps del guardado (v23, ADR 0005): u16 capacidad · u16 capacidad de cables · u16 componentes · u32 nextId · por fila (u8 kind · i16 x, y, x2, y2 ·
// u8 armed · u8 out · u8 inPrev · i32 counter · i32 charge · u32 cause · u32 id) · u16 cables · por cable
// (i16 from · i16 to · u8 port). El orden topológico y las casillas vigiladas no viajan: se derivan al cargar.
// Si content cambia la capacidad, `ensureTraps` la ajusta al cargar.
// v25: llega el foco (`spotlight`), que en el orden alfabético de componentOrder cae en el índice 10; los guardados
// anteriores corren un puesto los tipos de 10 en adelante (temporizador y cable trampa).
import { emptyTraps, type Traps } from '../world/traps';
import { NO_EVENT } from '../world/world';

const PER_NODE = 28;
const PER_WIRE = 5;

export function trapsBytes(t: Traps): number {
  return 4 + 2 + 4 + t.count * PER_NODE + 2 + t.wireCount * PER_WIRE;
}

export function writeTraps(view: DataView, start: number, t: Traps): number {
  view.setUint16(start, t.capacity, true);
  view.setUint16(start + 2, t.wireCapacity, true);
  let o = start + 4;
  view.setUint16(o, t.count, true);
  view.setUint32(o + 2, t.nextId, true);
  o += 6;
  for (let i = 0; i < t.count; i++, o += PER_NODE) {
    view.setUint8(o, t.kind[i] ?? 0);
    view.setInt16(o + 1, t.x[i] ?? 0, true);
    view.setInt16(o + 3, t.y[i] ?? 0, true);
    view.setInt16(o + 5, t.x2[i] ?? 0, true);
    view.setInt16(o + 7, t.y2[i] ?? 0, true);
    view.setUint8(o + 9, t.armed[i] ?? 0);
    view.setUint8(o + 10, t.out[i] ?? 0);
    view.setUint8(o + 11, t.inPrev[i] ?? 0);
    view.setInt32(o + 12, t.counter[i] ?? 0, true);
    view.setInt32(o + 16, t.charge[i] ?? 0, true);
    view.setUint32(o + 20, t.cause[i] ?? NO_EVENT, true);
    view.setUint32(o + 24, t.id[i] ?? 0, true);
  }
  view.setUint16(o, t.wireCount, true);
  o += 2;
  for (let w = 0; w < t.wireCount; w++, o += PER_WIRE) {
    view.setInt16(o, t.wireFrom[w] ?? 0, true);
    view.setInt16(o + 2, t.wireTo[w] ?? 0, true);
    view.setUint8(o + 4, t.wirePort[w] ?? 0);
  }
  return o;
}

/** Primer índice de componentOrder que se corrió al llegar el foco (v25). */
const SPOTLIGHT_KIND_V25 = 10;

export function readTraps(view: DataView, start: number, version: number): { traps: Traps; next: number } {
  const capacity = view.getUint16(start, true);
  const wireCapacity = view.getUint16(start + 2, true);
  let o = start + 4;
  const count = view.getUint16(o, true);
  const nextId = view.getUint32(o + 2, true);
  o += 6;
  const wireCount = view.getUint16(o + count * PER_NODE, true);
  const t = emptyTraps(Math.max(capacity, count), Math.max(wireCapacity, wireCount));
  t.count = count;
  t.nextId = nextId;
  for (let i = 0; i < count; i++, o += PER_NODE) {
    const kind = view.getUint8(o);
    t.kind[i] = version < 25 && kind >= SPOTLIGHT_KIND_V25 ? kind + 1 : kind;
    t.x[i] = view.getInt16(o + 1, true);
    t.y[i] = view.getInt16(o + 3, true);
    t.x2[i] = view.getInt16(o + 5, true);
    t.y2[i] = view.getInt16(o + 7, true);
    t.armed[i] = view.getUint8(o + 9);
    t.out[i] = view.getUint8(o + 10);
    t.inPrev[i] = view.getUint8(o + 11);
    t.counter[i] = view.getInt32(o + 12, true);
    t.charge[i] = view.getInt32(o + 16, true);
    t.cause[i] = view.getUint32(o + 20, true);
    t.id[i] = view.getUint32(o + 24, true);
  }
  o += 2;
  t.wireCount = wireCount;
  for (let w = 0; w < wireCount; w++, o += PER_WIRE) {
    t.wireFrom[w] = view.getInt16(o, true);
    t.wireTo[w] = view.getInt16(o + 2, true);
    t.wirePort[w] = view.getUint8(o + 4);
  }
  return { traps: t, next: o };
}
