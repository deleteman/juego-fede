// Snapshot de lo visible para el render, en un ArrayBuffer transferible (ADR 0003).
// v1 (LE, 16 bytes): version u16 · reservado u16 · tick u32 · playerX f32 · playerY f32
import type { World } from '../world/world';

export const SNAPSHOT_VERSION = 1;
export const SNAPSHOT_BYTES = 16;

/** Frame plano que el lector rellena in place; se reutiliza, nunca se crea por tick. */
export type SnapshotFrame = { tick: number; playerX: number; playerY: number };

export function createFrame(): SnapshotFrame {
  return { tick: 0, playerX: 0, playerY: 0 };
}

/** Escribe el snapshot en `out` sin reservar memoria. */
export function writeSnapshot(world: World, out: ArrayBuffer): void {
  if (out.byteLength < SNAPSHOT_BYTES) throw new Error('buffer de snapshot demasiado pequeño');
  const view = new DataView(out);
  view.setUint16(0, SNAPSHOT_VERSION, true);
  view.setUint16(2, 0, true);
  view.setUint32(4, world.tick, true);
  view.setFloat32(8, world.player.x, true);
  view.setFloat32(12, world.player.y, true);
}

/** Lee `buf` sobre `out`; false si la versión no coincide (cliente y worker desfasados). */
export function readSnapshot(buf: ArrayBuffer, out: SnapshotFrame): boolean {
  if (buf.byteLength < SNAPSHOT_BYTES) return false;
  const view = new DataView(buf);
  if (view.getUint16(0, true) !== SNAPSHOT_VERSION) return false;
  out.tick = view.getUint32(4, true);
  out.playerX = view.getFloat32(8, true);
  out.playerY = view.getFloat32(12, true);
  return true;
}
