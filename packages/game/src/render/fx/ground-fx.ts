// Efectos del fuego, la cal y el micelio en el sitio: llamas, chispas y humo mientras arde una casilla, ceniza al
// apagarse, polvo al encalar y esporas al brotar un nodo. Todo sale de comparar snapshots (ground-diff).
import { CONTENT } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { frameOf } from '../sheet';
import { createFlames } from './flames';
import { BURST, createGroundDiff, diffGround } from './ground-diff';
import { createParticles, PARTICLE, type ParticleKind } from './particles';

const POOL = 480;
const MAX_BURSTS = 64;
/** Partículas por ráfaga, por BURST (ceniza, polvo, esporas). */
const BURST_SIZE = [6, 5, 10] as const;
const BURST_PARTICLE: readonly ParticleKind[] = [PARTICLE.ash, PARTICLE.dust, PARTICLE.spore];
/** Chispas y humo por segundo y casilla ardiendo; se cuentan como mucho MAX_FLAMES casillas a la vez. */
const SPARKS_PER_S = 9;
const SMOKE_PER_S = 3;
const MAX_FLAMES = 48;
/** Componente horizontal del viento por rumbo (n, ne, e, se, s, sw, w, nw), como la lluvia. */
const WIND_X = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];

export type GroundFx = {
  /** Un snapshot nuevo: lanza las ráfagas de lo que cambió. */
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  update(deltaMs: number): void;
};

export function createGroundFx(scene: Phaser.Scene, width: number, height: number, depth: number): GroundFx {
  const diff = createGroundDiff(width * height, MAX_BURSTS);
  const [a, b, c] = CONTENT.render.flames;
  const flames = createFlames(scene, width, height, depth - 0.1, [frameOf(a), frameOf(b), frameOf(c)]);
  const particles = createParticles(scene, POOL, depth);
  let windX = 0;
  let sparkDebt = 0;
  let smokeDebt = 0;

  const at = (kind: ParticleKind, i: number, dy: number): void => {
    const tx = i % width;
    particles.spawn(kind, tx * TILE + TILE / 2, ((i - tx) / width) * TILE + TILE / 2 + dy, windX);
  };
  const fromFlames = (kind: ParticleKind, count: number, dy: number): void => {
    for (let k = 0; k < count; k++) at(kind, diff.burning[Math.floor(Math.random() * diff.burningCount)] ?? 0, dy);
  };

  return {
    onSnapshot(frame) {
      windX = WIND_X[frame.windDir] ?? 0;
      diffGround(diff, frame);
      flames.sync(frame);
      for (let k = 0; k < diff.burstCount; k++) {
        const b = diff.bursts[k * 2] ?? BURST.ash;
        const i = diff.bursts[k * 2 + 1] ?? 0;
        const kind = BURST_PARTICLE[b] ?? PARTICLE.ash;
        for (let j = 0; j < (BURST_SIZE[b] ?? 0); j++) at(kind, i, 0);
      }
    },
    update(deltaMs) {
      if (diff.burningCount > 0) {
        const flames = Math.min(diff.burningCount, MAX_FLAMES);
        sparkDebt += (flames * SPARKS_PER_S * deltaMs) / 1000;
        smokeDebt += (flames * SMOKE_PER_S * deltaMs) / 1000;
        const sparks = Math.floor(sparkDebt);
        const smoke = Math.floor(smokeDebt);
        sparkDebt -= sparks;
        smokeDebt -= smoke;
        fromFlames(PARTICLE.spark, sparks, -2);
        fromFlames(PARTICLE.smoke, smoke, -8);
      }
      flames.animate(deltaMs, diff.burning, diff.burningCount);
      particles.update(deltaMs);
    },
  };
}
