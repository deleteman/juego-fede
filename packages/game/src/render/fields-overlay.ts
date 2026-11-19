// Overlay de debug de los campos de la sim (olor, esporas, luz): la rejilla de celdas del snapshot como una textura de
// un píxel por celda, escalada al mapa con filtro lineal. Solo se sube con el overlay activo y un snapshot nuevo.
import type { FieldView } from '@barbecho/sim';
import * as Phaser from 'phaser';
import { TILE } from '../app';
import { FIELD_MODE, fieldMax, fieldPlane, paintField, type FieldMode } from './fields-read';

const KEY = 'fields-overlay';

export type FieldsOverlay = {
  /** Repinta con el campo `mode`; devuelve su máximo crudo (0 si apagado o vacío). */
  update(view: Readonly<FieldView>, mode: FieldMode): number;
};

/** `cellsW`×`cellsH` es la rejilla de content (terreno / cellTiles); si el snapshot trae otra, no se pinta. */
export function createFieldsOverlay(
  scene: Phaser.Scene,
  cellsW: number,
  cellsH: number,
  cellTiles: number,
  depth: number,
): FieldsOverlay {
  if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
  const tex = scene.textures.createCanvas(KEY, cellsW, cellsH);
  if (tex === null) throw new Error(`no se pudo crear la textura ${KEY}`);
  const img = tex.getContext().createImageData(cellsW, cellsH);
  const n = cellsW * cellsH;
  const image = scene.add
    .image(0, 0, KEY)
    .setOrigin(0, 0)
    .setScale(cellTiles * TILE)
    .setDepth(depth)
    .setVisible(false);

  return {
    update(view, mode) {
      const plane = fieldPlane(view, mode);
      const fits = view.cellsW === cellsW && view.cellsH === cellsH;
      image.setVisible(mode !== FIELD_MODE.off && fits);
      if (plane === null || !fits) return 0;
      const max = fieldMax(plane, n);
      paintField(plane, n, max, mode, img.data);
      tex.getContext().putImageData(img, 0, 0);
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      return max;
    },
  };
}
