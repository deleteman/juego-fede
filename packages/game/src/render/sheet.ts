// Hoja combinada: la de Kenney (49×22) más una fila con los sprites propios. Un único texture para
// sprites y tilemap; los índices de content (número o custom:<id>) se resuelven aquí.
import type * as Phaser from 'phaser';
import { CUSTOM_SPRITES, paintSprite } from './pixel-art';

export const SHEET_KEY = 'sheet';
const TILE = 16;
const COLS = 49;
const ROWS = 22;
const CUSTOM_IDS = Object.keys(CUSTOM_SPRITES).sort();
const FIRST_CUSTOM = COLS * ROWS;

/** Índice de frame en la hoja combinada para una referencia de content/data/config/render.json. */
export function frameOf(ref: number | string): number {
  if (typeof ref === 'number') return ref;
  const i = CUSTOM_IDS.indexOf(ref.replace(/^custom:/, ''));
  if (i < 0) throw new Error(`sprite propio desconocido: ${ref}`);
  return FIRST_CUSTOM + i;
}

/** Crea la hoja combinada a partir de la de Kenney ya cargada (`sourceKey`). Se llama una vez, en Preload. */
export function buildSheet(textures: Phaser.Textures.TextureManager, sourceKey: string): void {
  const source = textures.get(sourceKey).getSourceImage() as CanvasImageSource;
  const extraRows = Math.ceil(CUSTOM_IDS.length / COLS);
  const canvas = textures.createCanvas(SHEET_KEY, COLS * TILE, (ROWS + extraRows) * TILE);
  if (canvas === null) throw new Error('no se pudo crear la hoja combinada');
  const ctx = canvas.getContext();
  ctx.drawImage(source, 0, 0);
  CUSTOM_IDS.forEach((id, i) => {
    const f = FIRST_CUSTOM + i;
    paintSprite(ctx, CUSTOM_SPRITES[id] ?? [], (f % COLS) * TILE, Math.floor(f / COLS) * TILE);
  });
  canvas.refresh();
  const total = COLS * (ROWS + extraRows);
  for (let f = 0; f < total; f++) canvas.add(f, 0, (f % COLS) * TILE, Math.floor(f / COLS) * TILE, TILE, TILE);
}
