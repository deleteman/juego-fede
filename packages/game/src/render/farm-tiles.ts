// Qué frame de la hoja combinada dibuja cada tile de la granja según el snapshot. Puro: se prueba sin Phaser.
import type { Content } from '@barbecho/content';
import { FARM_FLAG, GROUND_FLAG, NODE_CROP } from '@barbecho/sim';
import { frameOf } from './sheet';

export const NO_FRAME = -1;

export type FarmFrames = {
  /** Piezas de la hilera labrada por vecinos: índice = (izquierda labrada ? 1 : 0) | (derecha labrada ? 2 : 0). */
  readonly tilled: readonly [number, number, number, number];
  readonly withered: number;
  /** Por índice + 1 en content.cropOrder: las tres fases de crecimiento y la de listo. */
  readonly growing: readonly (readonly [number, number, number])[];
  readonly ready: readonly number[];
  readonly pile: number;
  readonly ash: number;
  readonly limed: number;
};

export function farmFrames(content: Content): FarmFrames {
  const r = content.render;
  const none: [number, number, number] = [NO_FRAME, NO_FRAME, NO_FRAME];
  const growing: (readonly [number, number, number])[] = [none];
  const ready = [NO_FRAME];
  for (const id of content.cropOrder) {
    const c = r.crops[id];
    growing.push(c === undefined ? none : [frameOf(c.growing[0]), frameOf(c.growing[1]), frameOf(c.growing[2])]);
    ready.push(c === undefined ? NO_FRAME : frameOf(c.ready));
  }
  return {
    // sin vecinos · solo a la izquierda (extremo derecho) · solo a la derecha (extremo izquierdo) · ambos
    tilled: [frameOf(r.tilled.single), frameOf(r.tilled.right), frameOf(r.tilled.left), frameOf(r.tilled.middle)],
    withered: frameOf(r.withered),
    growing,
    ready,
    pile: frameOf(r.pile),
    ash: frameOf(r.ash),
    limed: frameOf(r.limed),
  };
}

const SOIL = FARM_FLAG.tilled | FARM_FLAG.withered;

/**
 * Frame de la capa de suelo: la tierra labrada, también bajo un cultivo o bajo restos (NO_FRAME = sin labrar).
 * La pieza de la hilera sale de los flags de los vecinos de izquierda y derecha (0 fuera del mapa).
 */
export function soilFrame(frames: FarmFrames, flags: number, left: number, right: number): number {
  if ((flags & SOIL) === 0) return NO_FRAME;
  return frames.tilled[((left & SOIL) !== 0 ? 1 : 0) | ((right & SOIL) !== 0 ? 2 : 0)] ?? NO_FRAME;
}

/** Frame de la capa de suelo quemado o encalado (byte GROUND_FLAG): lo que arde y la ceniza, si no la cal. */
export function groundFrame(frames: FarmFrames, ground: number): number {
  if ((ground & (GROUND_FLAG.burning | GROUND_FLAG.ash)) !== 0) return frames.ash;
  return (ground & GROUND_FLAG.limed) !== 0 ? frames.limed : NO_FRAME;
}

/** Frame de la capa de cultivos, encima de la de suelo (NO_FRAME = sin cultivo ni restos). */
export function cropFrame(frames: FarmFrames, crop: number, flags: number): number {
  if (crop === 0) return (flags & FARM_FLAG.withered) !== 0 ? frames.withered : NO_FRAME;
  if (crop === NODE_CROP) return frames.withered; // nodo de micelio: los restos, teñidos en farm-view
  const stage = flags & FARM_FLAG.stageMask;
  return stage === 3 ? (frames.ready[crop] ?? NO_FRAME) : (frames.growing[crop]?.[stage] ?? NO_FRAME);
}
