// Bloque de trampas del snapshot (v18), tras las ondas: los componentes colocados y sus cables, para que el render
// dibuje cada pieza, su señal de este tick y por dónde corre, y la UI sepa qué cablear, rearmar o probar.
// Cabecera u8 componentes · u8 cables · 2 —; por componente: id u32 · kind u8 (índice en componentOrder) · flags u8
// (TRAP_FLAG) · charge u8 (batería: carga / carga inicial × 255; 0 en el resto) · — · x i16 · y i16 · x2 i16 · y2 i16;
// por cable: from u8 · to u8 (filas de este bloque) · port u8 (0 in/a, 1 b, 2 power) · flags u8 (bit0: lleva señal).
import type { Content } from '@barbecho/content';
import type { World } from '../world/world';

export const MAX_TRAP_VIEWS = 64;
export const MAX_WIRE_VIEWS = 128;
const HEAD = 4;
const NODE = 16;
const WIRE = 4;
export const TRAPS_BYTES = HEAD + MAX_TRAP_VIEWS * NODE + MAX_WIRE_VIEWS * WIRE;

export const TRAP_FLAG = { armed: 1 << 0, on: 1 << 1 } as const;
export const WIRE_FLAG = { on: 1 << 0 } as const;

export type TrapView = {
  count: number;
  readonly id: Uint32Array;
  readonly kind: Uint8Array;
  readonly flags: Uint8Array;
  readonly charge: Uint8Array;
  readonly x: Int16Array;
  readonly y: Int16Array;
  readonly x2: Int16Array;
  readonly y2: Int16Array;
  wireCount: number;
  readonly wireFrom: Uint8Array;
  readonly wireTo: Uint8Array;
  readonly wirePort: Uint8Array;
  readonly wireFlags: Uint8Array;
};

export function createTrapView(): TrapView {
  return {
    count: 0,
    id: new Uint32Array(MAX_TRAP_VIEWS),
    kind: new Uint8Array(MAX_TRAP_VIEWS),
    flags: new Uint8Array(MAX_TRAP_VIEWS),
    charge: new Uint8Array(MAX_TRAP_VIEWS),
    x: new Int16Array(MAX_TRAP_VIEWS),
    y: new Int16Array(MAX_TRAP_VIEWS),
    x2: new Int16Array(MAX_TRAP_VIEWS),
    y2: new Int16Array(MAX_TRAP_VIEWS),
    wireCount: 0,
    wireFrom: new Uint8Array(MAX_WIRE_VIEWS),
    wireTo: new Uint8Array(MAX_WIRE_VIEWS),
    wirePort: new Uint8Array(MAX_WIRE_VIEWS),
    wireFlags: new Uint8Array(MAX_WIRE_VIEWS),
  };
}

export function copyTrapView(from: TrapView, to: TrapView): void {
  to.count = from.count;
  to.id.set(from.id);
  to.kind.set(from.kind);
  to.flags.set(from.flags);
  to.charge.set(from.charge);
  to.x.set(from.x);
  to.y.set(from.y);
  to.x2.set(from.x2);
  to.y2.set(from.y2);
  to.wireCount = from.wireCount;
  to.wireFrom.set(from.wireFrom);
  to.wireTo.set(from.wireTo);
  to.wirePort.set(from.wirePort);
  to.wireFlags.set(from.wireFlags);
}

/** Carga inicial por tipo (0 si no es batería); se rellena en cada escritura. */
const fullCharge = new Int32Array(256);

export function writeTraps(view: DataView, start: number, world: World, content: Content): void {
  const t = world.traps;
  const n = Math.min(t.count, MAX_TRAP_VIEWS);
  for (let k = 0; k < content.componentOrder.length; k++) {
    const c = content.components[content.componentOrder[k] ?? ''];
    fullCharge[k] = c?.behavior === 'battery' ? c.charge : 0;
  }
  for (let r = 0; r < n; r++) {
    const o = start + HEAD + r * NODE;
    const kind = t.kind[r] ?? 0;
    const full = fullCharge[kind] ?? 0;
    view.setUint32(o, t.id[r] ?? 0, true);
    view.setUint8(o + 4, kind);
    view.setUint8(o + 5, (t.armed[r] === 1 ? TRAP_FLAG.armed : 0) | (t.out[r] === 1 ? TRAP_FLAG.on : 0));
    view.setUint8(o + 6, full > 0 ? Math.min(255, Math.ceil(((t.charge[r] ?? 0) * 255) / full)) : 0);
    view.setInt16(o + 8, t.x[r] ?? 0, true);
    view.setInt16(o + 10, t.y[r] ?? 0, true);
    view.setInt16(o + 12, t.x2[r] ?? 0, true);
    view.setInt16(o + 14, t.y2[r] ?? 0, true);
  }
  const wiresAt = start + HEAD + MAX_TRAP_VIEWS * NODE;
  let w = 0;
  for (let k = 0; k < t.wireCount && w < MAX_WIRE_VIEWS; k++) {
    const from = t.wireFrom[k] ?? 0;
    const to = t.wireTo[k] ?? 0;
    if (from >= n || to >= n) continue; // un extremo fuera de las filas publicadas
    const o = wiresAt + w * WIRE;
    view.setUint8(o, from);
    view.setUint8(o + 1, to);
    view.setUint8(o + 2, t.wirePort[k] ?? 0);
    view.setUint8(o + 3, t.out[from] === 1 ? WIRE_FLAG.on : 0);
    w++;
  }
  view.setUint8(start, n);
  view.setUint8(start + 1, w);
}

export function readTraps(view: DataView, start: number, out: TrapView): void {
  out.count = Math.min(view.getUint8(start), MAX_TRAP_VIEWS);
  for (let r = 0; r < out.count; r++) {
    const o = start + HEAD + r * NODE;
    out.id[r] = view.getUint32(o, true);
    out.kind[r] = view.getUint8(o + 4);
    out.flags[r] = view.getUint8(o + 5);
    out.charge[r] = view.getUint8(o + 6);
    out.x[r] = view.getInt16(o + 8, true);
    out.y[r] = view.getInt16(o + 10, true);
    out.x2[r] = view.getInt16(o + 12, true);
    out.y2[r] = view.getInt16(o + 14, true);
  }
  const wiresAt = start + HEAD + MAX_TRAP_VIEWS * NODE;
  out.wireCount = Math.min(view.getUint8(start + 1), MAX_WIRE_VIEWS);
  for (let k = 0; k < out.wireCount; k++) {
    const o = wiresAt + k * WIRE;
    out.wireFrom[k] = view.getUint8(o);
    out.wireTo[k] = view.getUint8(o + 1);
    out.wirePort[k] = view.getUint8(o + 2);
    out.wireFlags[k] = view.getUint8(o + 3);
  }
}
