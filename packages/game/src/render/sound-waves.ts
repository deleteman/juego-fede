// Onda de cada ruido: un anillo que sale de la fuente a la velocidad del sonido de la sim y se para, rumbo a rumbo,
// donde ya no lo oye un zombie (lo mide la sim con muros y lluvia, snapshot-sounds). Al llegar a su borde queda un
// momento como un contorno tenue que se apaga: así se lee el alcance de cada golpe, silbido o petardo. Sin reglas
// de juego: solo dibuja lo que trae el snapshot. Va sobre la noche, para leerse cuando más importa.
import { CONTENT } from '@barbecho/content';
import { MAX_SOUND_VIEWS, REACH_UNIT, SOUND_RAYS, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../app';

/** Ondas a la vez; si se llenan, la nueva pisa a la más vieja. */
const SLOTS = MAX_SOUND_VIEWS;
/** Ticks que el contorno sigue visible tras llegar el frente a su borde. */
const LINGER_TICKS = 6;
const COLOR = 0xfff1d0;
const EDGE_ALPHA = 0.85;
const FILL_ALPHA = 0.07;
/** Vértices del contorno por cada rumbo de la sim: con 32 rumbos a secas, una onda de 20 tiles se ve como un polígono. */
const SUBDIV = 6;
/** Distancia (tiles) bajo la que dos pulsos del mismo tick son el mismo. */
const SAME_TILES = 0.01;

export type SoundWaves = {
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  /** `tick`: el tick interpolado del render. */
  draw(tick: number): void;
};

export function createSoundWaves(scene: Phaser.Scene, depth: number): SoundWaves {
  const g = scene.add.graphics().setDepth(depth);
  const speed = CONTENT.fields.sound.speedTilesPerTick;
  const used = new Uint8Array(SLOTS);
  const x = new Float32Array(SLOTS);
  const y = new Float32Array(SLOTS);
  const born = new Float64Array(SLOTS);
  /** Alcance en tiles por rumbo, y el mayor de cada onda. */
  const reach = new Float32Array(SLOTS * SOUND_RAYS);
  const far = new Float32Array(SLOTS);
  // Vértices del contorno: SUBDIV por rumbo de la sim, con el alcance interpolado entre rumbos vecinos.
  const points = SOUND_RAYS * SUBDIV;
  const cos = new Float32Array(points);
  const sin = new Float32Array(points);
  for (let v = 0; v < points; v++) {
    const a = (v * 2 * Math.PI) / points;
    cos[v] = Math.cos(a);
    sin[v] = Math.sin(a);
  }
  let active = 0;

  const known = (b: number, sx: number, sy: number): boolean => {
    for (let k = 0; k < SLOTS; k++) {
      if (
        used[k] === 1 &&
        born[k] === b &&
        Math.abs((x[k] ?? 0) - sx) < SAME_TILES &&
        Math.abs((y[k] ?? 0) - sy) < SAME_TILES
      )
        return true;
    }
    return false;
  };

  const freeSlot = (): number => {
    let oldest = 0;
    for (let k = 0; k < SLOTS; k++) {
      if (used[k] === 0) return k;
      if ((born[k] ?? 0) < (born[oldest] ?? 0)) oldest = k;
    }
    return oldest;
  };

  return {
    onSnapshot(frame) {
      const s = frame.sounds;
      for (let i = 0; i < s.count; i++) {
        const b = s.born[i] ?? 0;
        const sx = s.x[i] ?? 0;
        const sy = s.y[i] ?? 0;
        if (known(b, sx, sy)) continue;
        const k = freeSlot();
        if (used[k] === 0) active++;
        used[k] = 1;
        x[k] = sx;
        y[k] = sy;
        born[k] = b;
        let max = 0;
        for (let r = 0; r < SOUND_RAYS; r++) {
          const d = (s.reach[i * SOUND_RAYS + r] ?? 0) / REACH_UNIT;
          reach[k * SOUND_RAYS + r] = d;
          if (d > max) max = d;
        }
        far[k] = max;
      }
    },

    draw(tick) {
      if (active === 0) return;
      g.clear();
      for (let k = 0; k < SLOTS; k++) {
        if (used[k] === 0) continue;
        const age = tick - (born[k] ?? 0);
        const front = Math.max(0, age) * speed;
        const arrive = (far[k] ?? 0) / speed;
        const fade = 1 - Math.max(0, age - arrive) / LINGER_TICKS;
        if (fade <= 0) {
          used[k] = 0;
          active--;
          continue;
        }
        const cx = (x[k] ?? 0) * TILE;
        const cy = (y[k] ?? 0) * TILE;
        g.lineStyle(1, COLOR, EDGE_ALPHA * fade);
        g.fillStyle(COLOR, FILL_ALPHA * fade);
        g.beginPath();
        const row = k * SOUND_RAYS;
        for (let v = 0; v < points; v++) {
          const r = (v / SUBDIV) | 0;
          const t = (v - r * SUBDIV) / SUBDIV;
          const a = reach[row + r] ?? 0;
          const b = reach[row + ((r + 1) % SOUND_RAYS)] ?? 0;
          const d = Math.min(front, a + (b - a) * t) * TILE;
          const px = cx + (cos[v] ?? 0) * d;
          const py = cy + (sin[v] ?? 0) * d;
          if (v === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.fillPath();
        g.strokePath();
      }
      if (active === 0) g.clear();
    },
  };
}
