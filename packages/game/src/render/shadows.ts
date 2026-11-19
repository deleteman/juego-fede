// Sombras proyectadas: cada objeto del mapa (árbol, arbusto, valla, edificio) proyecta su propia silueta,
// volteada y aplastada desde su base, ligeramente corrida a la derecha como si el sol viniera del noroeste.
// Fija (no sigue la hora): se pinta en un lienzo del tamaño del mapa al arrancar la escena y se repinta
// solo cuando el mapa cambia (un árbol talado: tree-view.ts).
// Las sombras de lo que se mueve (jugador, agentes) van con su sprite.
import type * as Phaser from 'phaser';
import { TILE } from '../app';
import { packOffset, SHEET_KEY } from './sheet';

const KEY = 'shadows';
/** Opacidad de toda sombra (objetos, jugador, agentes): la misma para que se lean como una sola luz. */
export const SHADOW_ALPHA = 0.3;
/** Altura de la sombra respecto al objeto: el sol está alto. */
export const SHADOW_SQUASH = 0.5;
/** Corrimiento a la derecha por cada fila de tile por encima de la base (px). */
const SKEW = 3;

/**
 * Un sprite suelto de un tile que proyecta sombra: su frame de la hoja combinada y el tile de su base (x admite
 * medio tile). `row` = filas por encima de la base (las piezas altas de un edificio); `flipX`, en espejo.
 */
export type ShadowCaster = {
  readonly frame: number;
  readonly x: number;
  readonly y: number;
  readonly row?: number;
  readonly flipX?: boolean;
};

/** Pinta en `ctx` la silueta de `frame` reflejada bajo el tile base (bx, by), `row` filas por encima de él. */
function cast(
  ctx: CanvasRenderingContext2D,
  sheet: Phaser.Textures.Texture,
  src: CanvasImageSource,
  frame: number,
  bx: number,
  by: number,
  row: number,
  flipX = false,
): void {
  const f = sheet.get(frame);
  const h = TILE * SHADOW_SQUASH;
  ctx.save();
  // Del pie de la base hacia abajo: la fila `row` del objeto cae `row` alturas de sombra más lejos.
  ctx.translate(bx * TILE + row * SKEW + (flipX ? TILE : 0), (by + 1) * TILE + (row + 1) * h);
  ctx.scale(flipX ? -1 : 1, -SHADOW_SQUASH);
  ctx.drawImage(src, f.cutX, f.cutY, TILE, TILE, 0, 0, TILE, TILE);
  ctx.restore();
}

/**
 * `map` aporta las capas de Tiled `objects` (bases) y `occlusion` (lo alto que tapa al jugador); `pack` es el
 * tileset del mapa; `casters`, listas de sprites sueltos (almacenes, estaciones, vendedores, piezas de los solares)
 * que se leen en cada repintado: quien las cambia llama a la función devuelta.
 */
export function createShadows(
  scene: Phaser.Scene,
  map: Phaser.Tilemaps.Tilemap,
  pack: string,
  casters: readonly (readonly ShadowCaster[])[],
  depth: number,
): () => void {
  if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
  const tex = scene.textures.createCanvas(KEY, map.widthInPixels, map.heightInPixels);
  if (tex === null) throw new Error('no se pudo crear la textura de sombras');
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  const sheet = scene.textures.get(SHEET_KEY);
  const src = sheet.getSourceImage() as CanvasImageSource;
  const offset = packOffset(pack);
  const firstgid = map.getTileset(pack)?.firstgid ?? 1;
  const frameAt = (layer: string, x: number, y: number): number => {
    const t = map.getTileAt(x, y, false, layer);
    return t === null ? -1 : offset + t.index - firstgid;
  };

  const paint = (): void => {
    ctx.clearRect(0, 0, map.widthInPixels, map.heightInPixels);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const base = frameAt('objects', x, y);
        if (base < 0) continue;
        cast(ctx, sheet, src, base, x, y, 0);
        // La parte alta del mismo objeto: las casillas de oclusión justo encima de la base.
        for (let row = 1; y - row >= 0; row++) {
          const top = frameAt('occlusion', x, y - row);
          if (top < 0) break;
          cast(ctx, sheet, src, top, x, y, row);
        }
      }
    }
    for (const list of casters) for (const p of list) cast(ctx, sheet, src, p.frame, p.x, p.y, p.row ?? 0, p.flipX);

    silhouette(ctx, map.widthInPixels, map.heightInPixels);
    tex.refresh();
  };
  paint();
  scene.add.image(0, 0, KEY).setOrigin(0, 0).setAlpha(SHADOW_ALPHA).setDepth(depth);
  return paint;
}

/** Se queda la forma (alfa) de lo pintado y la rellena de negro. */
function silhouette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * Sombra de algo que se mueve: su silueta ya reflejada y aplastada, en una textura propia por frame (una vez).
 * Se coloca con su origen (centro arriba) en los pies del sprite.
 */
export function createSpriteShadow(scene: Phaser.Scene, frame: number, depth: number): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, spriteShadowKey(scene, frame)).setOrigin(0.5, 0).setAlpha(SHADOW_ALPHA).setDepth(depth);
}

/** Clave de la textura con la sombra de `frame`; la crea la primera vez. Para cambiar de postura con `setTexture`. */
export function spriteShadowKey(scene: Phaser.Scene, frame: number): string {
  const key = `${KEY}:${frame}`;
  const h = TILE * SHADOW_SQUASH;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, TILE, h);
    if (tex === null) throw new Error(`no se pudo crear la textura ${key}`);
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    const sheet = scene.textures.get(SHEET_KEY);
    // Base en la fila −1: su pie queda en y = 0 del lienzo y la sombra baja hasta h.
    cast(ctx, sheet, sheet.getSourceImage() as CanvasImageSource, frame, 0, -1, 0);
    silhouette(ctx, TILE, h);
    tex.refresh();
  }
  return key;
}
