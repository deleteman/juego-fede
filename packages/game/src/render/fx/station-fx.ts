// Efecto en el sitio de las estaciones que trabajan con ruido: en cada golpe que la sim emite desde una estación
// ocupada (un pulso nuevo de snapshot.sounds en su tile), serrín y astillas si la receta sierra, chispas si martilla
// (content: recipe.work). Sin reglas de juego: cuándo suena lo decide la sim; aquí solo se lee el snapshot.
import { CONTENT } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { createParticles, PARTICLE, WIND_X } from './particles';

const POOL = 48;
/** Distancia (tiles) entre el pulso y el centro de la estación para tomarlo por suyo. */
const SAME_TILES = 0.01;
const SAW_CHIPS = 8;
const SAW_DUST = 8;
const HAMMER_SPARKS = 12;

/** Ids ordenados, como los índices del snapshot (processingTables). */
const STATIONS = Object.keys(CONTENT.stations).sort();
const RECIPES = Object.keys(CONTENT.recipes).sort();

export type StationFx = {
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  update(deltaMs: number): void;
};

/** `depth`: serrín y astillas, con el resto de efectos. `glowDepth`: chispas, que dan luz y van sobre la noche. */
export function createStationFx(scene: Phaser.Scene, depth: number, glowDepth: number): StationFx {
  const particles = createParticles(scene, POOL, depth);
  const sparks = createParticles(scene, POOL, glowDepth);
  /** Último pulso atendido por estación (tick en que nació): un pulso sigue en el snapshot varios ticks. */
  const lastBorn = new Float64Array(STATIONS.length).fill(-1);

  return {
    onSnapshot(frame) {
      const s = frame.sounds;
      if (s.count === 0 || frame.jobCount === 0) return;
      const windX = WIND_X[frame.windDir] ?? 0;
      for (let j = 0; j < frame.jobCount; j++) {
        const k = (frame.jobStation[j] ?? 0) - 1;
        const station = CONTENT.stations[STATIONS[k] ?? ''];
        const work = CONTENT.recipes[RECIPES[(frame.jobRecipe[j] ?? 0) - 1] ?? '']?.work;
        if (station === undefined || work === undefined) continue;
        const cx = station.position[0] + 0.5;
        const cy = station.position[1] + 0.5;
        for (let i = 0; i < s.count; i++) {
          const born = s.born[i] ?? 0;
          if (born <= (lastBorn[k] ?? -1)) continue;
          if (Math.abs((s.x[i] ?? 0) - cx) > SAME_TILES || Math.abs((s.y[i] ?? 0) - cy) > SAME_TILES) continue;
          lastBorn[k] = born;
          // Sobre el tablero del banco: medio tile por encima de su centro.
          const px = cx * TILE;
          const py = cy * TILE - TILE / 4;
          if (work === 'saw') {
            for (let n = 0; n < SAW_CHIPS; n++) particles.spawn(PARTICLE.chip, px, py, windX);
            for (let n = 0; n < SAW_DUST; n++) particles.spawn(PARTICLE.dust, px, py + 2, windX);
          } else {
            for (let n = 0; n < HAMMER_SPARKS; n++) sparks.spawn(PARTICLE.spark, px, py, windX);
          }
        }
      }
    },
    update(deltaMs) {
      particles.update(deltaMs);
      sparks.update(deltaMs);
    },
  };
}
