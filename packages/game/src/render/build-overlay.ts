// Lo que el modo montar dibuja en el suelo (3.3a2b): la rejilla de casillas a tu alcance (te sigue al moverte), el
// fantasma de la pieza elegida con su chip de coste encima (el cable trampa, con sus dos estacas y el total al
// arrastrar) y un aro en la pieza seleccionada, con el cable en curso hasta el dedo. Solo lee `app.build` y el
// snapshot; qué se acepta lo decide la sim. Todo se crea una vez; con el modo cerrado no dibuja nada.
import { CONTENT } from '@barbecho/content';
import { inTrapReach, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE, type App } from '../app';
import { createCostChip, ON_DARK, type CostChip } from '../ui/cost-chip';
import { ghostCosts, NO_NODE, rowOf } from '../ui/build-mode/model';
import { componentFrame } from './trap-view';
import { SHEET_KEY } from './sheet';

const GRID = 0xffe9b0;
const GRID_ALPHA = 0.28;
const GHOST_ALPHA = 0.6;
const RING = 0xffd25a;
const TRIP_LINE = 0xaab4bc;
const CHIP_GAP = 3;
/** Fondo del chip: oscuro y casi opaco, para leer el «tienes/necesitas» sobre la hierba y de noche. */
const CHIP_BACK = 0x1a120c;
const CHIP_BACK_ALPHA = 0.85;
const CHIP_H = 16;

export type BuildOverlay = {
  /** (px, py): pies del jugador en tiles (interpolados). */
  draw(px: number, py: number, frame: Readonly<SnapshotFrame>): void;
};

export function createBuildOverlay(scene: Phaser.Scene, app: App, depth: number): BuildOverlay {
  const g = scene.add.graphics().setDepth(depth);
  const ghost = scene.add.image(0, 0, SHEET_KEY, 0).setAlpha(GHOST_ALPHA).setDepth(depth);
  const ghost2 = scene.add.image(0, 0, SHEET_KEY, 0).setAlpha(GHOST_ALPHA).setDepth(depth);
  const chips: CostChip[] = [createCostChip(scene, ON_DARK), createCostChip(scene, ON_DARK)];
  for (const c of chips) c.setDepth(depth + 0.01);
  const reach = CONTENT.farm.reach;
  const hideGhost = (): void => {
    ghost.setVisible(false);
    ghost2.setVisible(false);
    for (const c of chips) c.set(null);
  };
  hideGhost();

  return {
    draw(px, py, frame) {
      g.clear();
      const s = app.build;
      if (!s.open) {
        hideGhost();
        return;
      }
      // Rejilla: cada casilla cuyo centro está al alcance, con un marco fino.
      g.lineStyle(1, GRID, GRID_ALPHA);
      const r = Math.ceil(reach);
      const cx = Math.floor(px);
      const cy = Math.floor(py);
      for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
          if (inTrapReach(px, py, x, y, reach)) g.strokeRect(x * TILE + 1.5, y * TILE + 1.5, TILE - 3, TILE - 3);
        }
      }
      // Pieza seleccionada: aro y, si el dedo está abajo, el cable que se tiende hasta él.
      const row = s.node === NO_NODE ? -1 : rowOf(frame, s.node);
      if (row >= 0) {
        const nx = ((frame.traps.x[row] ?? 0) + 0.5) * TILE;
        const ny = ((frame.traps.y[row] ?? 0) + 0.5) * TILE;
        g.lineStyle(1, RING, 1).strokeCircle(nx, ny, TILE * 0.7);
      }
      if (s.piece === null) {
        hideGhost();
        return;
      }
      const k = s.ghost;
      const frameId = componentFrame(s.piece);
      const gx = (k.x + 0.5) * TILE;
      const gy = (k.y + 0.5) * TILE;
      ghost.setFrame(frameId).setPosition(gx, gy).setVisible(true);
      const trip = s.piece === 'tripwire';
      const twoStakes = trip && (k.x !== k.x2 || k.y !== k.y2);
      ghost2.setVisible(twoStakes);
      if (twoStakes) {
        const gx2 = (k.x2 + 0.5) * TILE;
        const gy2 = (k.y2 + 0.5) * TILE;
        ghost2.setFrame(frameId).setPosition(gx2, gy2);
        g.lineStyle(1, TRIP_LINE, GHOST_ALPHA).lineBetween(gx, gy, gx2, gy2);
      }
      // Chips de coste centrados sobre el fantasma (sobre la segunda estaca al arrastrar el cable trampa).
      const costs = ghostCosts(s, frame, CONTENT);
      let width = 0;
      chips.forEach((c, i) => {
        c.set(costs[i] ?? null);
        width += c.width + (i > 0 && c.width > 0 ? CHIP_GAP : 0);
      });
      let x = (twoStakes ? (k.x2 + 0.5) * TILE : gx) - width / 2;
      // Encima del fantasma, o debajo si el fantasma queda bajo el jugador (no tapar su cuerpo).
      const below = (twoStakes ? k.y2 : k.y) > Math.floor(py);
      const y = (twoStakes ? k.y2 : k.y) * TILE + (below ? TILE + 6 : -6);
      if (width > 0) {
        g.fillStyle(CHIP_BACK, CHIP_BACK_ALPHA).fillRoundedRect(x - 3, y - CHIP_H / 2 - 1, width + 6, CHIP_H + 2, 3);
      }
      for (const c of chips) {
        if (c.width === 0) continue;
        c.place(x, y);
        x += c.width + CHIP_GAP;
      }
    },
  };
}
