// Vista de la ficha de una pieza (modelo en ./card-model): arriba a la izquierda, lejos de la rejilla, de la franja y
// del HUD (que vive a la derecha). Icono, nombre, qué hace, qué necesita o en qué estado está y, al elegirla de la
// paleta, su coste contra la mochila. Pool fijo: nada se crea al cambiar de pieza.
import type * as Phaser from 'phaser';
import { componentFrame } from '../../render/trap-view';
import { SHEET_KEY } from '../../render/sheet';
import { createCostChip, ON_DARK, type CostChip } from '../cost-chip';
import type { Cost } from '../cost';
import type { Card } from './card-model';

const X = 6;
const Y = 6;
const W = 168;
const PAD = 5;
const ICON = 16;
const DEPTH = 15;
const TEXT = { fontFamily: 'monospace', fontSize: '8px', color: '#efe6d8' } as const;
const NOTE = '#ffd25a';
/**
 * Métricas fijas y enteras para el texto de varias líneas: medidas por el navegador salen con decimales, cada línea
 * cae a medio píxel y unas se ven más gruesas que otras.
 */
const METRICS = { ascent: 7, descent: 2, fontSize: 9 };
const CHIP_GAP = 6;

export type CardView = {
  /** `costs` vacío para una pieza ya colocada. */
  show(card: Card, id: string, costs: readonly Cost[]): void;
  hide(): void;
};

export function createCardView(scene: Phaser.Scene): CardView {
  const back = scene.add.rectangle(X, Y, W, 40, 0x000000, 0.8).setOrigin(0, 0).setStrokeStyle(1, 0x3d2516);
  const icon = scene.add.image(X + PAD + ICON / 2, Y + PAD + ICON / 2, SHEET_KEY, 0);
  const title = scene.add
    .text(X + PAD + ICON + 4, Y + PAD + ICON / 2, '', { ...TEXT, fontStyle: 'bold' })
    .setOrigin(0, 0.5);
  const chips: CostChip[] = [createCostChip(scene, ON_DARK), createCostChip(scene, ON_DARK)];
  const body = scene.add
    .text(X + PAD, 0, '', { ...TEXT, metrics: METRICS })
    .setWordWrapWidth(W - PAD * 2)
    .setLineSpacing(1);
  const lines = scene.add
    .text(X + PAD, 0, '', { ...TEXT, color: NOTE, metrics: METRICS })
    .setWordWrapWidth(W - PAD * 2)
    .setLineSpacing(1);
  const all = [back, icon, title, body, lines];
  for (const o of all) o.setDepth(DEPTH).setVisible(false);
  for (const c of chips) c.setDepth(DEPTH);

  return {
    show(card, id, costs) {
      for (const o of all) o.setVisible(true);
      icon.setFrame(componentFrame(id));
      title.setText(card.title);
      // Coste a la derecha del nombre, de derecha a izquierda.
      let right = X + W - PAD;
      chips.forEach((c, k) => {
        const cost = costs[costs.length - 1 - k];
        c.set(cost ?? null);
        c.setVisible(cost !== undefined);
        if (cost === undefined) return;
        right -= c.width;
        c.place(right, Y + PAD + ICON / 2);
        right -= CHIP_GAP;
      });
      // Y enteras: con medio píxel, el texto de 8 px se emborrona y el interlineado sale desigual.
      body.setY(Y + PAD + ICON + 4).setText(card.body);
      lines.setY(Math.round(body.y + body.height + 3)).setText(card.lines.join('\n'));
      back.setSize(W, Math.round(lines.y + lines.height - Y + PAD));
    },
    hide() {
      for (const o of all) o.setVisible(false);
      for (const c of chips) c.setVisible(false);
    },
  };
}
