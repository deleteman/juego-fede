// Zombies como rectángulos en un solo Graphics, redibujado al llegar cada snapshot (10 Hz).
// Provisional hasta el render de agentes (2.7): sin sprites, pool ni interpolación; los errantes son
// lentos (≤ 0,07 tiles por tick) y a 10 Hz no se nota el salto.
import type { SnapshotFrame } from '@barbecho/sim';
import { ZSTATE } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../app';

/** Color por estado: gris al derivar, ocre al investigar o seguir al rebaño, rojo al perseguir. */
const STATE_COLOR: Readonly<Record<number, number>> = {
  [ZSTATE.drift]: 0x7d8a6e,
  [ZSTATE.investigate]: 0xc9a14a,
  [ZSTATE.herd]: 0xa88a4a,
  [ZSTATE.chase]: 0xb8483a,
};
const W = 6;
const H = 10;

export type AgentsView = { update(frame: Readonly<SnapshotFrame>): void };

export function createAgentsView(scene: Phaser.Scene, depth: number): AgentsView {
  const g = scene.add.graphics().setDepth(depth);
  return {
    update(frame) {
      const a = frame.agents;
      g.clear();
      for (let i = 0; i < a.count; i++) {
        g.fillStyle(STATE_COLOR[a.state[i] ?? 0] ?? 0xffffff, 1);
        // Mismo origen que el jugador: x en tiles → centro del tile; los pies en la mitad baja.
        g.fillRect((a.x[i] ?? 0) * TILE + (TILE - W) / 2, (a.y[i] ?? 0) * TILE + TILE - H - 1, W, H);
      }
    },
  };
}
