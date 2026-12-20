// Muestra de la fuente pixel (`?fonttest=1`, solo devTools): un panel colocado por el layout con cuerpo, título y
// un texto que salta y se corta. Sirve para mirar en el navegador que la fuente se ve nítida. No es texto de juego.
import type * as Phaser from 'phaser';
import { BODY, TITLE } from './font';
import { UI_FONT } from './font-metrics';
import { box, fill, fixed, layoutRoot, textBox, type LayoutNode } from './layout';
import { ALPHA, COLOR, LAYER, SPACE, TEXT } from './theme';

const SAMPLE = [
  'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ ÁÉÍÓÚÜ',
  'abcdefghijklmnñopqrstuvwxyz áéíóúü',
  '0123456789 3J 8B 0O 1l ¿?¡! «»… %/+-=()',
];
const LONG =
  'Placa de presión: cierra el circuito cuando algo la pisa. Necesita cable hasta la pila y un sitio sin agua.';

/** Carga las dos variantes; la llama Preload. */
export function loadUiFonts(load: Phaser.Loader.LoaderPlugin): void {
  load.bitmapFont(UI_FONT.key, 'assets/ui-font/ui-font.png', 'assets/ui-font/ui-font.xml');
  load.bitmapFont(UI_FONT.boldKey, 'assets/ui-font/ui-font-bold.png', 'assets/ui-font/ui-font-bold.xml');
}

export function createFontSample(scene: Phaser.Scene, x: number, y: number, w: number, h: number): void {
  const title = textBox('Placa de presión', TITLE, { maxLines: 1 });
  const lines = SAMPLE.map((s) => textBox(s, BODY, { maxLines: 1 }));
  const long = textBox(LONG, BODY, { maxLines: 2, w: fixed(168) });
  const cut = textBox(LONG, BODY, { maxLines: 1, w: fill() });
  const root = box({ dir: 'col', pad: SPACE.l, gap: SPACE.m, w: fill(), h: fill() }, [title, ...lines, long, cut]);
  layoutRoot(root, x, y, w, h);
  scene.add
    .rectangle(root.x, root.y, root.width, root.height, COLOR.dark, ALPHA.panel)
    .setOrigin(0, 0)
    .setStrokeStyle(1, COLOR.border)
    .setDepth(LAYER.debug);
  const draw = (n: LayoutNode, font: string, color: number): void => {
    if (!n.text) return;
    scene.add
      .bitmapText(n.x, n.y, font, n.text.lines.join('\n'), UI_FONT.lineHeight)
      .setLineSpacing(0)
      .setTint(color)
      .setDepth(LAYER.debug);
  };
  draw(title, TEXT.title.font, COLOR.note);
  for (const l of lines) draw(l, TEXT.body.font, COLOR.text);
  draw(long, TEXT.body.font, COLOR.text);
  draw(cut, TEXT.body.font, COLOR.short);
}
