// Árboles del mapa que se talan: cada hachazo sacude el árbol, y cuando el snapshot marca sus tiles como
// talados (GROUND_FLAG.felled) se quitan de las capas objects y occlusion y se repintan las sombras.
// Los troncos (capa objects, oculta: queda como datos) se dibujan como sprites estáticos ordenados por la Y de su
// base, para que el jugador pase por delante o por detrás; las copas siguen en occlusion y tapan.
// Qué árbol cae y cuándo lo decide la sim; aquí solo se lee el snapshot. El puff y las astillas, combat-fx.ts.
import { CONTENT } from '@barbecho/content';
import { GROUND_FLAG, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../app';
import { ySortFrame } from './depth';
import { packOffset, SHEET_KEY } from './sheet';

/** Duración de la sacudida (s), amplitud (px) y vueltas. */
const SHAKE_S = 0.28;
const SHAKE_PX = 1.5;
const SHAKE_TURNS = 3;
/** Filas de copa que se sacuden con la base, como mucho. */
const MAX_ROWS = 4;

type Layer = Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer;

export type TreeView = {
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  /** Sacude el árbol cuya base es `tile` (un hachazo que aguanta). */
  shake(tile: number): void;
  update(deltaMs: number): void;
};

export function createTreeView(
  scene: Phaser.Scene,
  map: Phaser.Tilemaps.Tilemap,
  layers: { readonly objects: Layer; readonly occlusion: Layer | null },
  repaintShadows: () => void,
): TreeView {
  const { width } = CONTENT.terrain;
  const removed = new Uint8Array(width * CONTENT.terrain.height);
  const pack = CONTENT.render.mapTileset;
  const offset = packOffset(pack);
  const firstgid = map.getTileset(pack)?.firstgid ?? 1;
  // Un sprite por tile de la capa objects, creado una vez; null donde no hay tronco.
  const trunks: (Phaser.GameObjects.Image | null)[] = new Array<Phaser.GameObjects.Image | null>(removed.length).fill(
    null,
  );
  layers.objects.forEachTile((t) => {
    if (t.index < firstgid) return;
    const frame = offset + t.index - firstgid;
    trunks[t.y * width + t.x] = scene.add
      .image(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, SHEET_KEY, frame)
      .setDepth(ySortFrame(t.y * TILE, frame));
  });
  // Copia de la copa que tiembla, sobre occlusion; sus tiles se ocultan mientras. El tronco tiembla él mismo.
  const sprites: Phaser.GameObjects.Sprite[] = [];
  const hidden: (Phaser.Tilemaps.Tile | null)[] = new Array<Phaser.Tilemaps.Tile | null>(MAX_ROWS + 1).fill(null);
  for (let r = 1; r <= MAX_ROWS; r++)
    sprites[r] = scene.add
      .sprite(0, 0, SHEET_KEY, 0)
      .setDepth((layers.occlusion?.depth ?? 0) + 0.01)
      .setVisible(false);
  let left = 0;
  let shakeX = 0;
  let shaken: Phaser.GameObjects.Image | null = null;

  const stop = (): void => {
    for (let r = 1; r <= MAX_ROWS; r++) {
      sprites[r]?.setVisible(false);
      const t = hidden[r];
      if (t != null) t.setVisible(true);
      hidden[r] = null;
    }
    shaken?.setX(shakeX);
    shaken = null;
    left = 0;
  };

  return {
    onSnapshot(frame) {
      let changed = false;
      for (let i = 0; i < removed.length; i++) {
        if (removed[i] === 1 || ((frame.ground[i] ?? 0) & GROUND_FLAG.felled) === 0) continue;
        removed[i] = 1;
        const x = i % width;
        const y = (i - x) / width;
        layers.objects.removeTileAt(x, y);
        layers.occlusion?.removeTileAt(x, y);
        trunks[i]?.setVisible(false);
        changed = true;
      }
      if (!changed) return;
      stop();
      repaintShadows();
    },
    shake(tile) {
      stop();
      const x = tile % width;
      const y = (tile - x) / width;
      shaken = trunks[tile] ?? null;
      if (shaken === null) return;
      for (let r = 1; r <= MAX_ROWS && y - r >= 0; r++) {
        const t = layers.occlusion?.getTileAt(x, y - r) ?? null;
        if (t === null) break;
        hidden[r] = t;
        t.setVisible(false);
        sprites[r]
          ?.setFrame(offset + t.index - firstgid)
          .setPosition(x * TILE + TILE / 2, (y - r) * TILE + TILE / 2)
          .setVisible(true);
      }
      shakeX = x * TILE + TILE / 2;
      left = SHAKE_S;
    },
    update(deltaMs) {
      if (left <= 0) return;
      left -= deltaMs / 1000;
      if (left <= 0) return stop();
      const k = left / SHAKE_S;
      // La copa se mueve más que la base: el tronco aguanta abajo.
      const dx = Math.sin((1 - k) * SHAKE_TURNS * 2 * Math.PI) * SHAKE_PX * k;
      shaken?.setX(Math.round(shakeX + dx * 0.5));
      for (let r = 1; r <= MAX_ROWS; r++) {
        const s = sprites[r];
        if (s?.visible === true) s.setX(Math.round(shakeX + dx * (0.5 + r * 0.5)));
      }
    },
  };
}
