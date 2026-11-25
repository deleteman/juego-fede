// Roce (2.7e2e, pilar 4): lo que el jugador atraviesa (arbustos, cultivos, copas sobre él) se inclina hacia donde
// camina y, al dejarlo, rebota y vuelve a su sitio. Solo render: lee los pies y la velocidad de dos snapshots.
// Un pool fijo de huecos: el cultivo o la copa rozados se copian a un sprite propio (su tile se oculta mientras),
// el arbusto se inclina él mismo. Arbustos y cultivos giran sobre su base; las copas se desplazan en píxeles.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { TILE } from '../app';
import type { FarmView } from './farm-view';
import { SHEET_KEY } from './sheet';
import { createSway, kickSway, leanTarget, resetSway, stepSway, swayAtRest, swayPos } from './sway';
import type { TreeView } from './tree-view';

/** Huecos a la vez: tres columnas de pies como mucho, por cultivo, arbusto y dos filas de copa, más los que vuelven. */
const SLOTS = 8;
/** Giro máximo (rad, ~8°) de lo que se dobla sobre su base, y desplazamiento máximo (px) de una copa. */
const MAX_ANGLE = 0.14;
const CANOPY_PX = 1.5;

const KIND_CROP = 0;
const KIND_BUSH = 1;
const KIND_CANOPY = 2;

export type BrushView = {
  /** Pies del jugador (tiles) y su velocidad (tiles por tick); `deltaMs` del frame. */
  update(fx: number, fy: number, vx: number, vy: number, deltaMs: number): void;
};

export function createBrushView(
  scene: Phaser.Scene,
  farm: FarmView,
  trees: TreeView,
  depth: { readonly crops: number; readonly canopy: number },
): BrushView {
  const { width } = CONTENT.terrain;
  const speed = CONTENT.config.playerSpeed;
  const half = CONTENT.config.footHalfWidth;
  const sway = createSway(SLOTS);
  const tile = new Int32Array(SLOTS).fill(-1);
  const kind = new Uint8Array(SLOTS);
  const touched = new Uint8Array(SLOTS);
  /** Frame que lleva cada copia: setFrame solo cuando cambia. */
  const shown = new Int32Array(SLOTS).fill(-1);
  // Copia del cultivo o la copa rozados; el arbusto usa su propio sprite.
  const copies: Phaser.GameObjects.Sprite[] = [];
  for (let k = 0; k < SLOTS; k++) copies[k] = scene.add.sprite(0, 0, SHEET_KEY, 0).setVisible(false);
  let vxNow = 0;
  let vyNow = 0;

  /** Lado fijo de la casilla para el roce en vertical: un hash estable, no azar. */
  const side = (i: number): number => (Math.imul(i, 0x9e3779b1) >>> 31 === 1 ? 1 : -1);

  /** El tile que copia el hueco `k`, o null si ya no existe (cosechado, talado). */
  const source = (k: number): Phaser.Tilemaps.Tile | null => {
    const i = tile[k] ?? -1;
    const x = i % width;
    const y = (i - x) / width;
    return kind[k] === KIND_CROP ? farm.crop(x, y) : trees.canopy(x, y);
  };

  /** Tronco bajo la copa de la casilla `i`, o null. */
  const trunkOf = (i: number): Phaser.GameObjects.Image | null => {
    const x = i % width;
    return trees.canopyTrunk(x, (i - x) / width);
  };
  /** X de reposo (px, centro) de lo que está en la columna de la casilla `i`. */
  const home = (i: number): number => (i % width) * TILE + TILE / 2;

  const release = (k: number): void => {
    const i = tile[k] ?? -1;
    if (kind[k] === KIND_BUSH) {
      const b = trees.bush(i);
      if (b !== null)
        b.setRotation(0)
          .setOrigin(0.5, 0.5)
          .setY(b.y - TILE / 2);
    } else {
      if (kind[k] === KIND_CANOPY) trunkOf(i)?.setX(home(i));
      source(k)?.setVisible(true);
      copies[k]?.setVisible(false);
    }
    tile[k] = -1;
    resetSway(sway, k);
  };

  const touch = (kd: number, i: number): void => {
    let free = -1;
    for (let k = 0; k < SLOTS; k++) {
      if (tile[k] === i && kind[k] === kd) {
        touched[k] = 1;
        return;
      }
      if (free < 0 && tile[k] === -1) free = k;
    }
    if (free < 0) return;
    tile[free] = i;
    kind[free] = kd;
    touched[free] = 1;
    if (kd === KIND_BUSH)
      trees
        .bush(i)
        ?.setOrigin(0.5, 1)
        .setY(Math.floor(i / width) * TILE + TILE);
    const dir = leanTarget(vxNow, vyNow, speed, side(i));
    if (dir !== 0) kickSway(sway, free, dir);
  };

  /** Copia el tile al sprite del hueco (frame, tinte, sitio) y oculta el original; null si ya no está. */
  const mirror = (k: number): boolean => {
    const t = source(k);
    const s = copies[k];
    if (t === null || s === undefined) return false;
    const crop = kind[k] === KIND_CROP;
    const frame = crop ? t.index - (t.tileset?.firstgid ?? 0) : trees.canopyFrame(t);
    if (!s.visible || shown[k] !== frame) s.setFrame(frame);
    shown[k] = frame;
    if (crop)
      s.setOrigin(0.5, 1)
        .setPosition(t.x * TILE + TILE / 2, t.y * TILE + TILE)
        .setDepth(depth.crops);
    else
      s.setOrigin(0.5, 0.5)
        .setPosition(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2)
        .setDepth(depth.canopy);
    s.setTint(t.tint).setVisible(true);
    // farm-view reescribe el tile con putTileAt (uno nuevo, visible): se oculta en cada frame.
    t.setVisible(false);
    return true;
  };

  return {
    update(fx, fy, vx, vy, deltaMs) {
      vxNow = vx;
      vyNow = vy;
      touched.fill(0);
      const ty = Math.floor(fy);
      const x0 = Math.floor(fx - half);
      const x1 = Math.floor(fx + half);
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= width) continue;
        const i = ty * width + x;
        if (farm.crop(x, ty) !== null) touch(KIND_CROP, i);
        if (trees.bush(i) !== null) touch(KIND_BUSH, i);
        // El árbol chico no deja meterse: se roza también con el cuerpo, desde la casilla de abajo.
        if (ty > 0 && trees.rubFromBelow(i - width)) touch(KIND_BUSH, i - width);
        // El cuerpo ocupa la fila de los pies y la de encima: roza la copa bajo la que pasa.
        if (trees.canopy(x, ty) !== null) touch(KIND_CANOPY, i);
        if (ty > 0 && trees.canopy(x, ty - 1) !== null) touch(KIND_CANOPY, i - width);
      }
      const dt = deltaMs / 1000;
      for (let k = 0; k < SLOTS; k++) {
        const i = tile[k] ?? -1;
        if (i < 0) continue;
        const target = touched[k] === 1 ? leanTarget(vx, vy, speed, side(i)) : 0;
        stepSway(sway, k, target, dt);
        if (touched[k] !== 1 && swayAtRest(sway, k)) {
          release(k);
          continue;
        }
        // El rebote del muelle pasa de ±1; el giro se queda en su tope.
        const raw = swayPos(sway, k);
        const p = raw > 1 ? 1 : raw < -1 ? -1 : raw;
        if (kind[k] === KIND_BUSH) {
          const b = trees.bush(i);
          if (b === null) release(k);
          else b.setRotation(p * MAX_ANGLE);
          continue;
        }
        if (!mirror(k)) {
          release(k);
          continue;
        }
        const s = copies[k];
        if (s === undefined) continue;
        if (kind[k] === KIND_CROP) {
          s.setRotation(p * MAX_ANGLE);
          continue;
        }
        // Copa entera y tronco a medias, como el hachazo: el contorno se dobla en vez de partirse.
        s.setRotation(0).setX(s.x + Math.round(p * CANOPY_PX));
        trunkOf(i)?.setX(home(i) + Math.round(p * CANOPY_PX * 0.5));
      }
    },
  };
}
