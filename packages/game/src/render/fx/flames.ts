// Llamas sobre cada casilla ardiendo: una capa de tilemap propia cuyos tiles alternan tres poses.
// Se ponen o quitan al cambiar el snapshot; al animar solo se cambia el índice del tile (sin asignar nada).
import { GROUND_FLAG, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { SHEET_KEY } from '../sheet';

/** ms entre poses: rápido para que parpadee, lento para que se lea pixel art. */
const POSE_MS = 110;

export type Flames = {
  sync(frame: Readonly<SnapshotFrame>): void;
  /** Avanza la animación de las casillas de `burning` (las primeras `count`). */
  animate(deltaMs: number, burning: Uint32Array, count: number): void;
};

export function createFlames(
  scene: Phaser.Scene,
  width: number,
  height: number,
  depth: number,
  poses: readonly [number, number, number],
): Flames {
  const map = scene.make.tilemap({ width, height, tileWidth: TILE, tileHeight: TILE });
  const tileset = map.addTilesetImage(SHEET_KEY, SHEET_KEY, TILE, TILE, 0, 0);
  const layer = tileset === null ? null : map.createBlankLayer('flames', tileset, 0, 0, width, height);
  if (layer === null) throw new Error('no se pudo crear la capa de llamas');
  layer.setDepth(depth);
  const lit = new Uint8Array(width * height);
  let clock = 0;
  let pose = 0;

  return {
    sync(frame) {
      for (let i = 0; i < lit.length; i++) {
        const on = ((frame.ground[i] ?? 0) & GROUND_FLAG.burning) !== 0 ? 1 : 0;
        if (on === lit[i]) continue;
        lit[i] = on;
        const x = i % width;
        const y = (i - x) / width;
        if (on === 1) layer.putTileAt(poses[(pose + i) % 3] ?? poses[0], x, y);
        else layer.removeTileAt(x, y);
      }
    },
    animate(deltaMs, burning, count) {
      clock += deltaMs;
      if (clock < POSE_MS) return;
      clock %= POSE_MS;
      pose = (pose + 1) % 3;
      for (let k = 0; k < count; k++) {
        const i = burning[k] ?? 0;
        const x = i % width;
        const tile = layer.getTileAt(x, (i - x) / width);
        // Cada casilla desfasada según su índice: un incendio no parpadea al unísono.
        if (tile !== null) tile.index = poses[(pose + i) % 3] ?? poses[0];
      }
    },
  };
}
