// Leer el suelo de un vistazo: la humedad (oscurece la tierra) y los charcos del snapshot. La humedad es una
// textura de un píxel por tile escalada con filtro lineal, para que se lea como suelo mojado y no como cuadrícula;
// solo se sube cuando cambia algún nivel. Los charcos son un Graphics de rectángulos (puddle-shape) que solo se
// redibuja cuando cambia el nivel de alguno. Las sombras de los objetos van aparte (shadows.ts).
import type { Content } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import * as Phaser from 'phaser';
import { TILE } from '../app';
import { buildPuddleRects, createPuddleRects } from './puddle-shape';
import { moistureAlpha, moistureLevel, puddleLevel } from './soil-read';

const MOISTURE_KEY = 'soil-moisture';
/** Pardo oscuro: el agua oscurece la tierra. */
const MOISTURE_RGB = [0x24, 0x18, 0x0c] as const;
/** Agua opaca: los trozos de una mancha se solapan y con transparencia se verían las costuras. */
const PUDDLE_COLOR = 0x547991;
const GLINT_COLOR = 0xd8ecff;
/** Charcos a la vez: con el seed 7 hay 99 casillas de hondonada; el resto, si llueve mucho, no se pinta. */
const MAX_PUDDLES = 192;
/** Rectángulos por charco: hasta ~20 filas de elipse, dos puentes y un relleno. */
const RECTS_PER_PUDDLE = 24;

export type SoilView = { update(frame: Readonly<SnapshotFrame>): void };

/** Sube la imagen a la GPU. El filtro va después de `refresh`: con `pixelArt`, la subida lo devuelve a nearest. */
function upload(tex: Phaser.Textures.CanvasTexture, img: ImageData): void {
  tex.getContext().putImageData(img, 0, 0);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

/** `depth` es el de los cultivos: el suelo leído va entre la tierra de la granja y lo que crece encima. */
export function createSoilView(scene: Phaser.Scene, content: Content, depth: number): SoilView {
  const { width, height } = content.terrain;
  const n = width * height;

  if (scene.textures.exists(MOISTURE_KEY)) scene.textures.remove(MOISTURE_KEY);
  const wetTex = scene.textures.createCanvas(MOISTURE_KEY, width, height);
  if (wetTex === null) throw new Error(`no se pudo crear la textura ${MOISTURE_KEY}`);
  const wetImg = wetTex.getContext().createImageData(width, height);
  scene.add
    .image(0, 0, MOISTURE_KEY)
    .setOrigin(0, 0)
    .setScale(TILE)
    .setDepth(depth + 0.03);

  const puddles = scene.add.graphics().setDepth(depth + 0.04);
  const shape = createPuddleRects(MAX_PUDDLES * RECTS_PER_PUDDLE, MAX_PUDDLES);
  // Lo último pintado por tile; 0xff fuerza el primer pintado.
  const drawnWet = new Uint8Array(n).fill(0xff);
  const levels = new Uint8Array(n);

  const drawPuddles = (): void => {
    buildPuddleRects(shape, levels, width, height, TILE);
    puddles.clear();
    puddles.fillStyle(PUDDLE_COLOR, 1);
    const r = shape.rects;
    for (let k = 0; k < shape.count; k++)
      puddles.fillRect(r[k * 4] ?? 0, r[k * 4 + 1] ?? 0, r[k * 4 + 2] ?? 0, r[k * 4 + 3] ?? 0);
    puddles.fillStyle(GLINT_COLOR, 0.8);
    for (let k = 0; k < shape.glintCount; k++)
      puddles.fillRect(shape.glints[k * 2] ?? 0, shape.glints[k * 2 + 1] ?? 0, 2, 1);
  };

  return {
    update(frame) {
      let wetDirty = false;
      let puddleDirty = false;
      for (let i = 0; i < n; i++) {
        const wet = moistureLevel(frame.moisture[i] ?? 0);
        if (wet !== drawnWet[i]) {
          drawnWet[i] = wet;
          const o = i * 4;
          wetImg.data[o] = MOISTURE_RGB[0];
          wetImg.data[o + 1] = MOISTURE_RGB[1];
          wetImg.data[o + 2] = MOISTURE_RGB[2];
          wetImg.data[o + 3] = Math.round(moistureAlpha(wet) * 255);
          wetDirty = true;
        }
        const p = puddleLevel(frame.puddle[i] ?? 0);
        if (p !== levels[i]) {
          levels[i] = p;
          puddleDirty = true;
        }
      }
      if (wetDirty) upload(wetTex, wetImg);
      if (puddleDirty) drawPuddles();
    },
  };
}
