// Capas de tierra labrada, suelo quemado o encalado, cultivos y pilas: solo se reescriben los tiles que cambian.
import type { Content } from '@barbecho/content';
import { FARM_FLAG, GROUND_FLAG, NODE_CROP, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { cropFrame, farmFrames, groundFrame, NO_FRAME, pileFrame, soilFrame } from './farm-tiles';
import { SHEET_KEY } from './sheet';

/** Tinte de un cultivo con sed: amarillento, se lee de un vistazo. */
const THIRSTY_TINT = 0xffd27a;
/** Encharcada: azul frío, el contrapunto del amarillo de sed. */
const SOGGY_TINT = 0x8fb4ff;
/** Listo y pasándose: pardo, entre el color de listo y el de los restos. */
const OVERRIPE_TINT = 0xc89a6a;
/** Tierra apelmazada bajo los restos de un cultivo marchito: apagada, pide volver a labrar. */
const PACKED_TINT = 0xb0a090;
/** Nodo de micelio: violeta pálido, lo único del hongo que se ve sin lámpara UV. */
const NODE_TINT = 0xd0a0ff;
/** Casilla ardiendo: la ceniza teñida de brasa. */
const EMBER_TINT = 0xff7a3a;

export type FarmView = {
  update(frame: Readonly<SnapshotFrame>): void;
  /** Tile de cultivo en (x, y), o null; el roce lo copia y lo inclina (brush-view.ts). */
  crop(x: number, y: number): Phaser.Tilemaps.Tile | null;
};

/**
 * Tilemap en blanco, alineado con el de Tiled: un mapa de Tiled no admite tilesets que no estén en su JSON,
 * y la hoja combinada (Kenney + sprites propios) no lo está.
 */
export function createFarmView(scene: Phaser.Scene, content: Content, depth: number): FarmView {
  const { width, height } = content.terrain;
  const map = scene.make.tilemap({ width, height, tileWidth: 16, tileHeight: 16 });
  const tileset = map.addTilesetImage(SHEET_KEY, SHEET_KEY, 16, 16, 0, 0);
  if (tileset === null) throw new Error('no se pudo añadir la hoja combinada al mapa de la granja');
  const soil = map.createBlankLayer('soil', tileset, 0, 0, width, height);
  const ground = map.createBlankLayer('ground', tileset, 0, 0, width, height);
  const crops = map.createBlankLayer('crops', tileset, 0, 0, width, height);
  const piles = map.createBlankLayer('piles', tileset, 0, 0, width, height);
  if (soil === null || ground === null || crops === null || piles === null)
    throw new Error('no se pudieron crear las capas de la granja');
  soil.setDepth(depth);
  ground.setDepth(depth + 0.02);
  crops.setDepth(depth + 0.05);
  piles.setDepth(depth + 0.1);
  const frames = farmFrames(content);
  // Lo último dibujado por tile; 0xff fuerza el primer dibujado.
  const drawnCrop = new Uint8Array(width * height).fill(0xff);
  const drawnFlags = new Uint8Array(width * height).fill(0xff);
  const drawnGround = new Uint8Array(width * height).fill(0xff);
  // La pieza de hilera depende de los vecinos: se compara la pieza, no los flags del tile (−2 = sin dibujar).
  const drawnSoil = new Int32Array(width * height).fill(-2);

  return {
    crop: (x, y) => (x < 0 || x >= width || y < 0 || y >= height ? null : crops.getTileAt(x, y)),
    update(frame) {
      for (let i = 0; i < width * height; i++) {
        const crop = frame.farmCrop[i] ?? 0;
        const flags = frame.farmFlags[i] ?? 0;
        const g = frame.ground[i] ?? 0;
        const x = i % width;
        const y = (i - x) / width;
        const left = x > 0 ? (frame.farmFlags[i - 1] ?? 0) : 0;
        const right = x < width - 1 ? (frame.farmFlags[i + 1] ?? 0) : 0;
        const s = soilFrame(frames, flags, left, right);
        const packed = (flags & FARM_FLAG.withered) !== 0;
        if (s !== drawnSoil[i] || flags !== drawnFlags[i]) {
          drawnSoil[i] = s;
          if (s === NO_FRAME) soil.removeTileAt(x, y);
          else soil.putTileAt(s, x, y).tint = packed ? PACKED_TINT : 0xffffff;
        }
        if (crop === drawnCrop[i] && flags === drawnFlags[i] && g === drawnGround[i]) continue;
        drawnCrop[i] = crop;
        drawnFlags[i] = flags;
        drawnGround[i] = g;
        const gf = groundFrame(frames, g);
        if (gf === NO_FRAME) ground.removeTileAt(x, y);
        else ground.putTileAt(gf, x, y).tint = (g & GROUND_FLAG.burning) !== 0 ? EMBER_TINT : 0xffffff;
        const f = cropFrame(frames, crop, flags);
        if (f === NO_FRAME) crops.removeTileAt(x, y);
        else {
          const tile = crops.putTileAt(f, x, y);
          tile.tint =
            crop === NODE_CROP
              ? NODE_TINT
              : (flags & FARM_FLAG.thirsty) !== 0
                ? THIRSTY_TINT
                : (flags & FARM_FLAG.soggy) !== 0
                  ? SOGGY_TINT
                  : (flags & FARM_FLAG.overripe) !== 0
                    ? OVERRIPE_TINT
                    : 0xffffff;
        }
        if ((flags & FARM_FLAG.pile) !== 0) piles.putTileAt(pileFrame(frames, g), x, y);
        else piles.removeTileAt(x, y);
      }
    },
  };
}
