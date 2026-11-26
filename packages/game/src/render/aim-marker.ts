// Marcador de a qué apunta el botón contextual (`app.target`) y del lanzamiento (`app.aim`), más la marca de
// hacia dónde mira el jugador: una flechita a sus pies. Al engancharse a algo nuevo, el marco late una vez. Con un
// zombie enganchado, el marco lo sigue con la misma interpolación que su sprite. Sin reglas de juego.
import { CONTENT } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE, type App } from '../app';
import { frameOf, SHEET_KEY } from './sheet';

/** Puntos de la línea de puntería: uno cada AIM_DOT px. */
const AIM_DOT = 4;
/** Latido al cambiar de objetivo: escala inicial y ms hasta volver a 1. */
const PULSE_SCALE = 1.5;
const PULSE_MS = 180;
/** Flecha de la mirada: a cuántos px de los pies (separada de su contorno), tamaño de cada bloque y abertura (px). */
const PIP_DIST = 10;
const PIP_SIZE = 2;
const PIP_WING = 2;
const PIP_COLOR = 0xffe9b0;
const PIP_EDGE = 0x2a1e14;
/** El marco sobre un zombie va a media altura de su cuerpo, no en los pies. */
const AGENT_LIFT = TILE / 2;
/** Distancia en tiles a la que se busca, en el snapshot, al zombie del punto enganchado. */
const MATCH_TILES = 0.25;

export type AimMarker = {
  /** (px, py): pies del jugador en px. `prev`/`curr`/`alpha`: los del render de agentes. */
  draw(
    px: number,
    py: number,
    prev: Readonly<SnapshotFrame>,
    curr: Readonly<SnapshotFrame>,
    alpha: number,
    delta: number,
  ): void;
};

export function createAimMarker(scene: Phaser.Scene, app: App, depth: number): AimMarker {
  const marker = scene.add.sprite(0, 0, SHEET_KEY, frameOf(CONTENT.render.ui.target)).setDepth(depth);
  const line = scene.add.graphics().setDepth(depth);
  let lastX = NaN;
  let lastY = NaN;
  let lastAgent = false;
  let pulse = 0;

  /** Fila de `curr` cuyo zombie está en (x, y) (el punto que escribió la UI), o −1. */
  const rowAt = (curr: Readonly<SnapshotFrame>, x: number, y: number): number => {
    const a = curr.agents;
    for (let i = 0; i < a.count; i++)
      if (Math.abs((a.x[i] ?? 0) - x) <= MATCH_TILES && Math.abs((a.y[i] ?? 0) - y) <= MATCH_TILES) return i;
    return -1;
  };

  return {
    draw(px, py, prev, curr, alpha, delta) {
      const aim = app.aim;
      const t = app.target;
      line.clear();
      // A dónde mira: siempre, también sin objetivo (la flecha dice hacia dónde buscará el botón).
      const len = Math.hypot(t.fx, t.fy) || 1;
      // Una punta de flecha de tres bloques (la punta, delante; las alas, a los lados), con contorno oscuro de
      // 1 px: un punto suelto se confunde con el contorno del pie o con una flor.
      const ux = t.fx / len;
      const uy = t.fy / len;
      const cx = px + ux * PIP_DIST;
      const cy = py + uy * PIP_DIST;
      for (let pass = 0; pass < 2; pass++) {
        const edge = pass === 0 ? 1 : 0;
        line.fillStyle(pass === 0 ? PIP_EDGE : PIP_COLOR, pass === 0 ? 0.85 : 1);
        for (let k = -1; k <= 1; k++) {
          // k = 0: la punta, un ala por delante; k = ±1: las alas, a los lados.
          const ax = cx + (k === 0 ? ux * PIP_WING : -uy * PIP_WING * k);
          const ay = cy + (k === 0 ? uy * PIP_WING : ux * PIP_WING * k);
          line.fillRect(
            Math.round(ax - PIP_SIZE / 2) - edge,
            Math.round(ay - PIP_SIZE / 2) - edge,
            PIP_SIZE + 2 * edge,
            PIP_SIZE + 2 * edge,
          );
        }
      }

      if (aim.active) {
        marker
          .setVisible(true)
          .setScale(1)
          .setPosition(aim.x * TILE + TILE / 2, aim.y * TILE + TILE / 2);
        const dx = marker.x - px;
        const dy = marker.y - (py - TILE / 2);
        const dots = Math.floor(Math.hypot(dx, dy) / AIM_DOT);
        line.fillStyle(0xefe6d8, 0.7);
        for (let k = 1; k < dots; k++)
          line.fillRect(Math.round(px + (dx * k) / dots), Math.round(py - TILE / 2 + (dy * k) / dots), 1, 1);
        return;
      }
      marker.setVisible(t.visible);
      if (!t.visible) {
        lastX = NaN;
        return;
      }
      // Engancharse a otra cosa late; seguir al mismo zombie que se mueve, no.
      const moved = t.agent ? !lastAgent || Math.hypot(t.x - lastX, t.y - lastY) > 1 : t.x !== lastX || t.y !== lastY;
      if (moved) pulse = PULSE_MS;
      lastX = t.x;
      lastY = t.y;
      lastAgent = t.agent;
      pulse = Math.max(0, pulse - delta);
      marker.setScale(1 + ((PULSE_SCALE - 1) * pulse) / PULSE_MS);

      let x = t.x;
      let y = t.y;
      if (t.agent) {
        const i = rowAt(curr, x, y);
        if (i >= 0 && i < prev.agents.count) {
          x = (prev.agents.x[i] ?? x) + (x - (prev.agents.x[i] ?? x)) * alpha;
          y = (prev.agents.y[i] ?? y) + (y - (prev.agents.y[i] ?? y)) * alpha;
        }
      }
      marker.setPosition(x * TILE, y * TILE - (t.agent ? AGENT_LIFT : 0));
    },
  };
}
