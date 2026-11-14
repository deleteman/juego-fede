// Guardado binario little-endian con versión (ADR 0002).
// v1: magic u32 · version u16 · seed u32 · tick u32 · nextEventId u32
//     · rngCount u16 · [nameLen u8 · name ascii · 4×u32]* (ordenado por nombre)
//     · cmdCount u32 · [opcode u8]*
import type { World } from '../world/world';
import { COMMAND_OPCODES, commandFromOpcode, type Command } from './commands';
import { asciiBytes, type RngStates } from './rng';

export const SCHEMA_VERSION = 1;
const MAGIC = 0x43425242; // "BRBC" en little-endian

export type DeserializeResult = { ok: true; world: World } | { ok: false; reason: string };

export function serialize(world: World): ArrayBuffer {
  const names = [...world.rng.keys()].sort();
  const encoded = names.map(asciiBytes);
  let size = 4 + 2 + 4 + 4 + 4 + 2 + 4 + world.commands.length;
  for (const bytes of encoded) {
    if (bytes.length > 255) throw new Error('nombre de secuencia de más de 255 bytes');
    size += 1 + bytes.length + 16;
  }

  const buf = new ArrayBuffer(size);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let o = 0;
  view.setUint32(o, MAGIC, true);
  view.setUint16((o += 4), SCHEMA_VERSION, true);
  view.setUint32((o += 2), world.seed, true);
  view.setUint32((o += 4), world.tick, true);
  view.setUint32((o += 4), world.nextEventId, true);
  view.setUint16((o += 4), names.length, true);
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
  for (const command of world.commands) view.setUint8(o++, COMMAND_OPCODES[command.type]);
  return buf;
}

/** Lector de v1. Cuando exista v2, `readV1` seguirá devolviendo el World actual. */
function readV1(view: DataView, start: number): DeserializeResult {
  let o = start;
  const seed = view.getUint32(o, true);
  const tick = view.getUint32((o += 4), true);
  const nextEventId = view.getUint32((o += 4), true);
  const rngCount = view.getUint16((o += 4), true);
  o += 2;
  const rng: RngStates = new Map();
  for (let i = 0; i < rngCount; i++) {
    const len = view.getUint8(o++);
    let name = '';
    for (let c = 0; c < len; c++) name += String.fromCharCode(view.getUint8(o++));
    const state = new Uint32Array(4);
    for (let w = 0; w < 4; w++, o += 4) state[w] = view.getUint32(o, true);
    rng.set(name, state);
  }
  const cmdCount = view.getUint32(o, true);
  o += 4;
  const commands: Command[] = [];
  for (let i = 0; i < cmdCount; i++) {
    const op = view.getUint8(o++);
    const command = commandFromOpcode(op);
    if (command === null) return { ok: false, reason: `opcode de comando desconocido: ${op}` };
    commands.push(command);
  }
  if (o !== view.byteLength) return { ok: false, reason: 'bytes sobrantes tras el guardado' };
  return { ok: true, world: { seed, tick, nextEventId, rng, commands } };
}

const READERS: Readonly<Record<number, (view: DataView, start: number) => DeserializeResult>> = {
  1: readV1,
};

export function deserialize(buf: ArrayBuffer): DeserializeResult {
  const view = new DataView(buf);
  if (view.byteLength < 6) return { ok: false, reason: 'guardado truncado' };
  if (view.getUint32(0, true) !== MAGIC) return { ok: false, reason: 'no es un guardado de Barbecho' };
  const version = view.getUint16(4, true);
  const reader = READERS[version];
  if (reader === undefined) return { ok: false, reason: `versión de guardado desconocida: ${version}` };
  try {
    return reader(view, 6);
  } catch (e) {
    // DataView lanza RangeError al leer fuera del buffer.
    if (e instanceof RangeError) return { ok: false, reason: 'guardado truncado' };
    throw e;
  }
}
