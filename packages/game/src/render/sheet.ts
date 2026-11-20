// Hoja combinada: los packs de content/data/config/render.json copiados tile a tile a una rejilla única,
// más los sprites propios al final. Un único texture para sprites y tilemaps; `pack:índice` y
// `custom:<id>` se resuelven aquí a un frame global.
import { CONTENT, type RenderConfig } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { CUSTOM_SPRITES, paintSprite } from './pixel-art';

export const SHEET_KEY = 'sheet';
const TILE = 16;
/** Columnas de la rejilla combinada (la del pack más ancho). */
const COLS = 49;

type Layout = { readonly offsets: ReadonlyMap<string, number>; readonly customFirst: number; readonly total: number };

function layoutOf(render: RenderConfig): Layout {
  const offsets = new Map<string, number>();
  let next = 0;
  for (const [id, pack] of Object.entries(render.packs)) {
    offsets.set(id, next);
    next += pack.cols * pack.rows;
  }
  return { offsets, customFirst: next, total: next + CUSTOM_IDS.length };
}

const CUSTOM_IDS = Object.keys(CUSTOM_SPRITES).sort();
const LAYOUT = layoutOf(CONTENT.render);
/** Por frame, la última fila con algún píxel opaco (−1 si está vacío): donde el dibujo toca el suelo. */
const BOTTOM = new Int8Array(Math.ceil(LAYOUT.total / COLS) * COLS).fill(TILE - 1);

/** Última fila opaca del frame (0–15): la base visible de lo que dibuja. Hasta montar la hoja, 15. */
export function opaqueBottom(frame: number): number {
  return BOTTOM[frame] ?? TILE - 1;
}

/** Frame global para una referencia de render.json. */
export function frameOf(ref: string): number {
  const [pack = '', index = ''] = ref.split(':');
  if (pack === 'custom') {
    const i = CUSTOM_IDS.indexOf(index);
    if (i < 0) throw new Error(`sprite propio desconocido: ${ref}`);
    return LAYOUT.customFirst + i;
  }
  const offset = LAYOUT.offsets.get(pack);
  if (offset === undefined) throw new Error(`pack desconocido: ${ref}`);
  return offset + Number(index);
}

/** Primer frame global de un pack (para alinear el tileset del mapa de Tiled). */
export function packOffset(pack: string): number {
  return frameOf(`${pack}:0`);
}

/** Crea la hoja combinada con los packs ya cargados (clave de textura = id del pack). Una vez, en Preload. */
export function buildSheet(textures: Phaser.Textures.TextureManager): void {
  const rows = Math.ceil(LAYOUT.total / COLS);
  const canvas = textures.createCanvas(SHEET_KEY, COLS * TILE, rows * TILE);
  if (canvas === null) throw new Error('no se pudo crear la hoja combinada');
  const ctx = canvas.getContext();
  const at = (f: number): [number, number] => [(f % COLS) * TILE, Math.floor(f / COLS) * TILE];
  for (const [id, pack] of Object.entries(CONTENT.render.packs)) {
    const source = textures.get(id).getSourceImage() as CanvasImageSource;
    const offset = LAYOUT.offsets.get(id) ?? 0;
    for (let i = 0; i < pack.cols * pack.rows; i++) {
      const [x, y] = at(offset + i);
      ctx.drawImage(source, (i % pack.cols) * TILE, Math.floor(i / pack.cols) * TILE, TILE, TILE, x, y, TILE, TILE);
    }
  }
  CUSTOM_IDS.forEach((id, i) => {
    const [x, y] = at(LAYOUT.customFirst + i);
    paintSprite(ctx, CUSTOM_SPRITES[id] ?? [], x, y);
  });
  canvas.refresh();
  const px = ctx.getImageData(0, 0, COLS * TILE, rows * TILE).data;
  for (let f = 0; f < rows * COLS; f++) {
    const [x, y] = at(f);
    canvas.add(f, 0, x, y, TILE, TILE);
    BOTTOM[f] = lastOpaqueRow(px, COLS * TILE, x, y);
  }
}

/** Última fila del tile en (x, y) con algún píxel de alfa > 0, o −1. */
function lastOpaqueRow(px: Uint8ClampedArray, width: number, x: number, y: number): number {
  for (let r = TILE - 1; r >= 0; r--)
    for (let c = 0; c < TILE; c++) if ((px[((y + r) * width + x + c) * 4 + 3] ?? 0) > 0) return r;
  return -1;
}
