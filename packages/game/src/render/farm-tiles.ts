// Qué frame de la hoja combinada dibuja cada tile de la granja según el snapshot. Puro: se prueba sin Phaser.
import type { Content } from '@barbecho/content';
import { FARM_FLAG } from '@barbecho/sim';
import { frameOf } from './sheet';

export const NO_FRAME = -1;

export type FarmFrames = {
  readonly tilled: number;
  readonly growing: readonly [number, number, number];
  /** Por índice + 1 en content.cropOrder: el icono del objeto que da (para «listo»). */
  readonly ready: readonly number[];
  readonly pile: number;
};

export function farmFrames(content: Content): FarmFrames {
  const r = content.render;
  const ready = [NO_FRAME];
  for (const id of content.cropOrder) {
    const item = content.crops[id]?.item ?? '';
    const ref = r.items[item];
    ready.push(ref === undefined ? NO_FRAME : frameOf(ref));
  }
  return {
    tilled: frameOf(r.tilled),
    growing: [frameOf(r.growing[0]), frameOf(r.growing[1]), frameOf(r.growing[2])],
    ready,
    pile: frameOf(r.pile),
  };
}

/** Frame de la capa de cultivos para un tile (NO_FRAME = vacío). */
export function cropFrame(frames: FarmFrames, crop: number, flags: number): number {
  if (crop !== 0) {
    const stage = flags & FARM_FLAG.stageMask;
    return stage === 3 ? (frames.ready[crop] ?? NO_FRAME) : (frames.growing[stage] ?? NO_FRAME);
  }
  return (flags & FARM_FLAG.tilled) !== 0 ? frames.tilled : NO_FRAME;
}
