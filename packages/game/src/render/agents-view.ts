// Zombies como rectángulos en un solo Graphics, redibujado al llegar cada snapshot (10 Hz).
// Provisional hasta el render de agentes (2.7): sin sprites, pool ni interpolación; los errantes son
// lentos (≤ 0,07 tiles por tick) y a 10 Hz no se nota el salto.
import type { SnapshotFrame } from '@barbecho/sim';
import { ZKIND, ZSTATE } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../app';
import { SHADOW_ALPHA } from './shadows';

/** Color por estado: gris al derivar, ocre al investigar o seguir al rebaño, rojo al perseguir, apagado aturdido o derribado. */
const STATE_COLOR: Readonly<Record<number, number>> = {
  [ZSTATE.drift]: 0x7d8a6e,
  [ZSTATE.investigate]: 0xc9a14a,
  [ZSTATE.herd]: 0xa88a4a,
  [ZSTATE.chase]: 0xb8483a,
  [ZSTATE.stunned]: 0x9a9c84,
  [ZSTATE.down]: 0x646b58,
};
const W = 6;
const H = 10;
const HEAD = 3;
const GRITON_HEAD = 0xe8e0c8;
const STAR = 0xffe08a;
/** Estrellitas del aturdido: dos que giran sobre la cabeza, un paso por snapshot. */
const STAR_R = 4;
const STAR_STEP = 0.9;

export type AgentsView = { update(frame: Readonly<SnapshotFrame>): void };

export function createAgentsView(scene: Phaser.Scene, depth: number): AgentsView {
  const g = scene.add.graphics().setDepth(depth);
  return {
    update(frame) {
      const a = frame.agents;
      g.clear();
      for (let i = 0; i < a.count; i++) {
        // Mismo origen que el jugador: x en tiles → centro del tile; los pies en la mitad baja.
        const state = a.state[i] ?? 0;
        if (state === ZSTATE.down) {
          // Derribado: tumbado de lado sobre su propia sombra, apoyado en el suelo del tile.
          const lx = (a.x[i] ?? 0) * TILE + (TILE - H) / 2;
          const ly = (a.y[i] ?? 0) * TILE + TILE - W + 1;
          g.fillStyle(0x000000, SHADOW_ALPHA);
          g.fillRect(lx - 1, ly + W - 3, H + 2, 3);
          g.fillStyle(STATE_COLOR[state] ?? 0xffffff, 1);
          g.fillRect(lx, ly, H, W - 2);
          if (a.kind[i] === ZKIND.griton) {
            g.fillStyle(GRITON_HEAD, 1);
            g.fillRect(lx - HEAD, ly, HEAD, W - 2);
          }
          continue;
        }
        const left = (a.x[i] ?? 0) * TILE + (TILE - W) / 2;
        const top = (a.y[i] ?? 0) * TILE + TILE - H - 1;
        // Sombra de contacto bajo los pies, hasta que tengan sprite y silueta propia (2.7).
        g.fillStyle(0x000000, SHADOW_ALPHA);
        g.fillRect(left - 1, top + H - 1, W + 2, 3);
        g.fillStyle(STATE_COLOR[state] ?? 0xffffff, 1);
        g.fillRect(left, top, W, H);
        if (a.kind[i] === ZKIND.griton) {
          // Gritón: mismo color de estado y una cabeza pálida, para distinguirlo en el corro.
          g.fillStyle(GRITON_HEAD, 1);
          g.fillRect(left, top - HEAD, W, HEAD);
        }
        if (state === ZSTATE.stunned) {
          const cx = left + W / 2;
          const cy = top - HEAD - 2;
          const ph = frame.tick * STAR_STEP + i;
          g.fillStyle(STAR, 1);
          for (let k = 0; k < 2; k++) {
            const ang = ph + k * Math.PI;
            const sx = Math.round(cx + Math.cos(ang) * STAR_R);
            const sy = Math.round(cy + Math.sin(ang) * 1.5);
            g.fillRect(sx - 1, sy, 3, 1);
            g.fillRect(sx, sy - 1, 1, 3);
          }
        }
      }
    },
  };
}
