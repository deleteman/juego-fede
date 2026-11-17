// Feedback del agua en el sitio: una onda y gotas cuando el jugador o un zombie entra en un charco, y huellas
// mojadas que se secan detrás del jugador al salir. Pools creados al arrancar; nada se crea ni se destruye por frame.
import { MAX_AGENT_VIEWS, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { createParticles, PARTICLE, type Particles } from './particles';
import { createTrail, createWaterDiff, diffWater, trailStep } from './water-diff';

const RINGS = 24;
const RING_TTL = 0.7;
/** Ancho de la onda al nacer y al apagarse (px), aplastada en perspectiva como el charco. */
const RING_FROM = 4;
const RING_TO = 18;
const RING_ASPECT = 0.6;
const RING_COLOR = 0xd8ecff;
const DROPLETS = 64;
const DROPS_PER_SPLASH = 4;
const PRINTS = 32;
const PRINT_TTL = 4;
const PRINT_COLOR = 0x2c3e52;
const PRINT_ALPHA = 0.55;
/** Separación de los pies a cada lado del rumbo (px). */
const FOOT_GAP = 2;
/** Los pies quedan en la base del tile: el sprite está centrado en él. */
const FEET_DY = TILE / 2 - 2;

export type WaterFx = {
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  /** `playerX`/`playerY` en tiles, interpolados como el sprite del jugador. */
  update(deltaMs: number, playerX: number, playerY: number): void;
};

/** `depth` es el de los charcos (bajo el jugador); `dropDepth`, el de las gotas (sobre él). */
export function createWaterFx(scene: Phaser.Scene, depth: number, dropDepth: number): WaterFx {
  const diff = createWaterDiff(MAX_AGENT_VIEWS, RINGS);
  const trail = createTrail();
  const drops: Particles = createParticles(scene, DROPLETS, dropDepth);
  const rings: Phaser.GameObjects.Ellipse[] = [];
  for (let k = 0; k < RINGS; k++)
    rings.push(scene.add.ellipse(0, 0, RING_FROM, RING_FROM).setDepth(depth).setVisible(false));
  const ringLife = new Float32Array(RINGS);
  const prints: Phaser.GameObjects.Rectangle[] = [];
  for (let k = 0; k < PRINTS; k++)
    prints.push(scene.add.rectangle(0, 0, 2, 2, PRINT_COLOR, PRINT_ALPHA).setDepth(depth).setVisible(false));
  const printLife = new Float32Array(PRINTS);
  let nextRing = 0;
  let nextPrint = 0;
  let live = 0;

  const splash = (px: number, py: number): void => {
    const k = nextRing;
    nextRing = (nextRing + 1) % RINGS;
    if (ringLife[k] === 0) live++;
    ringLife[k] = RING_TTL;
    rings[k]?.setPosition(px, py).setScale(1, RING_ASPECT).setStrokeStyle(1, RING_COLOR, 0.9).setVisible(true);
    for (let j = 0; j < DROPS_PER_SPLASH; j++) drops.spawn(PARTICLE.droplet, px, py - 1, 0);
  };

  const footprint = (px: number, py: number): void => {
    const k = nextPrint;
    nextPrint = (nextPrint + 1) % PRINTS;
    if (printLife[k] === 0) live++;
    printLife[k] = PRINT_TTL;
    prints[k]?.setPosition(Math.round(px), Math.round(py)).setAlpha(1).setVisible(true);
  };

  return {
    onSnapshot(frame) {
      diffWater(diff, frame);
      for (let k = 0; k < diff.rippleCount; k++) {
        const x = diff.ripples[k * 2] ?? 0;
        const y = diff.ripples[k * 2 + 1] ?? 0;
        splash(x * TILE + TILE / 2, y * TILE + TILE / 2 + FEET_DY);
      }
    },
    update(deltaMs, playerX, playerY) {
      const px = playerX * TILE + TILE / 2;
      const py = playerY * TILE + TILE / 2 + FEET_DY;
      const side = trailStep(trail, px, py, diff.playerWet);
      if (side !== 0) {
        // El pie se separa en perpendicular al rumbo: a los lados si va en vertical, arriba/abajo si en horizontal.
        const vertical = Math.abs(trail.dirY) >= Math.abs(trail.dirX);
        footprint(px + (vertical ? side * FOOT_GAP : 0), py + (vertical ? 0 : side * FOOT_GAP));
      }
      drops.update(deltaMs);
      if (live === 0) return;
      const dt = deltaMs / 1000;
      for (let k = 0; k < RINGS; k++) {
        const l = ringLife[k] ?? 0;
        if (l === 0) continue;
        const r = rings[k];
        const left = Math.max(0, l - dt);
        ringLife[k] = left;
        if (left === 0) {
          live--;
          r?.setVisible(false);
          continue;
        }
        const t = 1 - left / RING_TTL;
        const s = (RING_FROM + (RING_TO - RING_FROM) * t) / RING_FROM;
        // Escala la geometría fija (cambiar el tamaño rehace el trazado) y adelgaza el trazo para que siga en 1 px.
        r?.setScale(s, s * RING_ASPECT).setStrokeStyle(1 / s, RING_COLOR, 0.9 * (1 - t));
      }
      for (let k = 0; k < PRINTS; k++) {
        const l = printLife[k] ?? 0;
        if (l === 0) continue;
        const left = Math.max(0, l - dt);
        printLife[k] = left;
        if (left === 0) {
          live--;
          prints[k]?.setVisible(false);
          continue;
        }
        prints[k]?.setAlpha(left / PRINT_TTL);
      }
    },
  };
}
