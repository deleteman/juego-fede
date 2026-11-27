// Panel de menú con el UI Pack: fondo 9-slice, título, cabeceras de columna y filas en pool (nada se crea
// al abrir ni al refrescar). Solo dibuja un MenuModel y dice qué fila hay bajo un toque.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from '../app';
import { frameOf, SHEET_KEY } from '../render/sheet';
import { createCostChip, ON_PANEL } from './cost-chip';
import type { MenuModel } from './menu-model';

const W = 280;
/** Arriba fijo y alto según las filas: con 7 filas por columna termina en y ≈ 200, sobre el feed del HUD. */
const Y0 = 18;
const X0 = 40;
const ROWS_PER_COLUMN = 7;
/** La fila del pack deja 2 px transparentes arriba y abajo: con 18 px el texto no pisa el borde. */
const ROW_H = 18;
const ROW_GAP = 2;
const PAD = 10;
const TEXT = { fontFamily: 'monospace', fontSize: '8px', color: '#4a3220' } as const;
const DEPTH = 20;
/** Chips de coste por fila (las recetas piden una o dos cosas); van pegados al borde derecho. */
const MAX_COSTS = 2;
const CHIP_GAP = 6;

/** Lo que hay bajo un toque: una fila, el botón de cerrar, el panel (se ignora) o fuera. */
export type MenuHit = { kind: 'row'; index: number } | { kind: 'close' } | { kind: 'panel' } | { kind: 'outside' };

export type MenuView = {
  readonly visible: boolean;
  show(model: MenuModel): void;
  hide(): void;
  hit(x: number, y: number): MenuHit;
};

export function createMenuView(scene: Phaser.Scene): MenuView {
  const ui = CONTENT.render.ui;
  // Corrido a la izquierda: el HUD (hora, clima, monedas) ocupa la esquina de arriba a la derecha.
  const x0 = X0;
  const y0 = Y0;
  const shade = scene.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, 0x000000, 0.35).setOrigin(0, 0);
  const panel = scene.add.nineslice(x0, y0, SHEET_KEY, frameOf(ui.panel), W, 60, 5, 5, 5, 5).setOrigin(0, 0);
  const title = scene.add.text(x0 + PAD, y0 + 7, '', { ...TEXT, fontStyle: 'bold' });
  const close = scene.add.sprite(x0 + W - 12, y0 + 12, SHEET_KEY, frameOf(ui.close));
  const headers = [0, 1].map(() => scene.add.text(0, y0 + 22, '', { ...TEXT, color: '#8a6a48' }));
  const rowFrame = frameOf(ui.row);
  const rows = Array.from({ length: ROWS_PER_COLUMN * 2 }, () => ({
    bg: scene.add.nineslice(0, 0, SHEET_KEY, rowFrame, 10, ROW_H, 3, 3, 5, 5).setOrigin(0, 0),
    label: scene.add.text(0, 0, '', TEXT),
    chips: Array.from({ length: MAX_COSTS }, () => createCostChip(scene, ON_PANEL)),
    /** Índice en model.rows, o −1 si la fila del pool está libre. */
    index: -1,
  }));
  type Piece =
    Phaser.GameObjects.Rectangle | Phaser.GameObjects.NineSlice | Phaser.GameObjects.Text | Phaser.GameObjects.Sprite;
  const all: Piece[] = [shade, panel, title, close, ...headers];
  for (const r of rows) all.push(r.bg, r.label);
  for (const o of all) o.setDepth(DEPTH);
  for (const r of rows) for (const c of r.chips) c.setDepth(DEPTH);
  const setVisible = (v: boolean): void => {
    for (const o of all) o.setVisible(v);
    for (const r of rows) for (const c of r.chips) c.setVisible(v);
  };
  setVisible(false);
  let visible = false;
  let height = 60;

  return {
    get visible() {
      return visible;
    },
    show(model) {
      visible = true;
      setVisible(true);
      title.setText(model.title);
      const two = model.columns !== null;
      const colW = two ? (W - PAD * 3) / 2 : W - PAD * 2;
      const top = y0 + (two ? 34 : 24);
      headers.forEach((h, c) => {
        h.setText(model.columns?.[c] ?? '').setX(x0 + PAD + c * (colW + PAD));
      });
      const used = [0, 0];
      for (const r of rows) r.index = -1;
      model.rows.forEach((m, index) => {
        const n = used[m.column] ?? 0;
        if (n >= ROWS_PER_COLUMN) return;
        used[m.column] = n + 1;
        const r = rows[m.column * ROWS_PER_COLUMN + n];
        if (r === undefined) return;
        const x = x0 + PAD + m.column * (colW + PAD);
        const y = top + n * (ROW_H + ROW_GAP);
        const active = m.command !== null || m.close;
        r.index = index;
        r.bg.setPosition(x, y).setSize(colW, ROW_H).setVisible(active);
        r.label
          .setPosition(x + 5, y + 4)
          .setText(m.label)
          .setAlpha(active ? 1 : 0.7);
        // Chips de derecha a izquierda: el último coste queda pegado al borde.
        let right = x + colW - 5;
        r.chips.forEach((c, k) => {
          const cost = m.costs[m.costs.length - 1 - k];
          c.set(cost ?? null);
          if (cost === undefined) return;
          right -= c.width;
          c.place(right, y + ROW_H / 2);
          right -= CHIP_GAP;
        });
      });
      for (const r of rows) {
        if (r.index >= 0) continue;
        r.bg.setVisible(false);
        r.label.setText('');
        for (const c of r.chips) c.set(null);
      }
      const tallest = Math.max(1, used[0] ?? 0, used[1] ?? 0);
      height = top - y0 + tallest * (ROW_H + ROW_GAP) - ROW_GAP + PAD;
      panel.setSize(W, height);
    },
    hide() {
      visible = false;
      setVisible(false);
    },
    hit(x, y) {
      if (Math.hypot(x - close.x, y - close.y) <= 10) return { kind: 'close' };
      for (const r of rows) {
        if (r.index >= 0 && r.bg.visible && r.bg.getBounds().contains(x, y)) return { kind: 'row', index: r.index };
      }
      const inside = x >= x0 && x <= x0 + W && y >= y0 && y <= y0 + height;
      return inside ? { kind: 'panel' } : { kind: 'outside' };
    },
  };
}
