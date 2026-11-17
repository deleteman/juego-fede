// Leer el suelo de un vistazo: la sombra de los árboles (estática, desde content), la humedad (oscurece la
// tierra) y los charcos del snapshot. Sombra y humedad son texturas de un píxel por tile escaladas con filtro
// lineal, para que se lean como luz y no como cuadrícula; la humedad solo se sube cuando cambia algún nivel.
// Los charcos son elipses de un pool creado al arrancar, que solo se tocan cuando cambia su nivel.
import type { Content } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import * as Phaser from 'phaser';
import { TILE } from '../app';
import { moistureAlpha, moistureLevel, puddleLevel, puddleWidth, shadeAlpha } from './soil-read';

const SHADE_KEY = 'soil-shade';
const MOISTURE_KEY = 'soil-moisture';
/** Sombra fría y humedad parda: la sombra apaga, el agua oscurece la tierra. */
const SHADE_RGB = [0x14, 0x22, 0x30] as const;
const MOISTURE_RGB = [0x24, 0x18, 0x0c] as const;
const PUDDLE_COLOR = 0x4f78a8;
const PUDDLE_ALPHA = 0.8;
const GLINT_COLOR = 0xd8ecff;
/** Charcos a la vez: con el seed 7 hay 99 casillas de hondonada; el resto, si llueve mucho, no se pinta. */
const MAX_PUDDLES = 192;
/** Un charco se ve en perspectiva: más ancho que alto. */
const PUDDLE_ASPECT = 0.75;

export type SoilView = { update(frame: Readonly<SnapshotFrame>): void };

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (tex === null) throw new Error(`no se pudo crear la textura ${key}`);
  return tex;
}

/** Sube la imagen a la GPU. El filtro va después de `refresh`: con `pixelArt`, la subida lo devuelve a nearest. */
function upload(tex: Phaser.Textures.CanvasTexture, img: ImageData): void {
  tex.getContext().putImageData(img, 0, 0);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

function overlay(scene: Phaser.Scene, key: string, depth: number): void {
  scene.add.image(0, 0, key).setOrigin(0, 0).setScale(TILE).setDepth(depth);
}

/** Pinta el píxel `i` de `data` con el color y la opacidad dados. */
function paint(data: Uint8ClampedArray, i: number, rgb: readonly [number, number, number], alpha: number): void {
  data[i * 4] = rgb[0];
  data[i * 4 + 1] = rgb[1];
  data[i * 4 + 2] = rgb[2];
  data[i * 4 + 3] = Math.round(alpha * 255);
}

/** `depth` es el de los cultivos: el suelo leído va entre la tierra de la granja y lo que crece encima. */
export function createSoilView(scene: Phaser.Scene, content: Content, depth: number): SoilView {
  const { width, height, shade } = content.terrain;
  const n = width * height;

  const shadeTex = canvasTexture(scene, SHADE_KEY, width, height);
  const shadeCtx = shadeTex.getContext();
  const shadeImg = shadeCtx.createImageData(width, height);
  for (let i = 0; i < n; i++) paint(shadeImg.data, i, SHADE_RGB, shadeAlpha(shade[i] ?? 0));
  upload(shadeTex, shadeImg);

  const wetTex = canvasTexture(scene, MOISTURE_KEY, width, height);
  const wetImg = wetTex.getContext().createImageData(width, height);
  overlay(scene, MOISTURE_KEY, depth + 0.03);
  overlay(scene, SHADE_KEY, depth + 0.035);

  const pools: Phaser.GameObjects.Ellipse[] = [];
  const glints: Phaser.GameObjects.Rectangle[] = [];
  for (let k = 0; k < MAX_PUDDLES; k++) {
    pools.push(
      scene.add
        .ellipse(0, 0, TILE, TILE, PUDDLE_COLOR, PUDDLE_ALPHA)
        .setSmoothness(16)
        .setDepth(depth + 0.04)
        .setVisible(false),
    );
    glints.push(
      scene.add
        .rectangle(0, 0, 2, 1, GLINT_COLOR, 0.8)
        .setDepth(depth + 0.041)
        .setVisible(false),
    );
  }
  // Pila de huecos libres y hueco de cada tile (−1 = sin charco pintado).
  const free = new Int16Array(MAX_PUDDLES);
  for (let k = 0; k < MAX_PUDDLES; k++) free[k] = MAX_PUDDLES - 1 - k;
  let freeCount = MAX_PUDDLES;
  const slotOf = new Int16Array(n).fill(-1);
  // Lo último pintado por tile; 0xff fuerza el primer pintado.
  const drawnWet = new Uint8Array(n).fill(0xff);
  const drawnPuddle = new Uint8Array(n);

  const showPuddle = (i: number, level: number): void => {
    let slot = slotOf[i] ?? -1;
    if (level === 0) {
      if (slot === -1) return;
      pools[slot]?.setVisible(false);
      glints[slot]?.setVisible(false);
      free[freeCount++] = slot;
      slotOf[i] = -1;
      return;
    }
    if (slot === -1) {
      if (freeCount === 0) return;
      slot = free[--freeCount] ?? 0;
      slotOf[i] = slot;
    }
    const x = (i % width) * TILE + TILE / 2;
    const y = Math.floor(i / width) * TILE + TILE / 2;
    // Escala sobre la geometría fija del pool: cambiar el tamaño de un Shape rehace su trazado.
    const w = puddleWidth(level);
    pools[slot]
      ?.setPosition(x, y)
      .setScale(w / TILE, (w * PUDDLE_ASPECT) / TILE)
      .setVisible(true);
    glints[slot]?.setPosition(Math.round(x - w / 4), Math.round(y - (w * PUDDLE_ASPECT) / 4)).setVisible(level > 1);
  };

  return {
    update(frame) {
      let dirty = false;
      for (let i = 0; i < n; i++) {
        const wet = moistureLevel(frame.moisture[i] ?? 0);
        if (wet !== drawnWet[i]) {
          drawnWet[i] = wet;
          paint(wetImg.data, i, MOISTURE_RGB, moistureAlpha(wet));
          dirty = true;
        }
        const p = puddleLevel(frame.puddle[i] ?? 0);
        if (p !== drawnPuddle[i]) {
          drawnPuddle[i] = p;
          showPuddle(i, p);
        }
      }
      if (dirty) upload(wetTex, wetImg);
    },
  };
}
