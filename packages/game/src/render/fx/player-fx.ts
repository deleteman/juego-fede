// El cuerpo del jugador cuenta lo que le pasa, leído del snapshot (PLAYER_FLAG, grabTaps): agarrado tiembla
// pegado al zombie y un anillo de puntos alrededor se enciende con cada toque (cuántos faltan para soltarse);
// al soltarse, un empujón; al morder, un destello rojo; herido, cojea al andar. Sin reglas: solo lectura.
import { CONTENT } from '@barbecho/content';
import { PLAYER_FLAG, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { CFX, type CombatFxKind } from './combat-queue';
import { createParticles, PARTICLE } from './particles';

const RING_R = 11;
const SHAKE_MS = 45;
const KICK_PX = 3;
const KICK_S = 0.25;
const BITE_S = 0.18;
const BITE_TINT = 0xff6a5a;
/** Cojera: un paso cada STEP_S y el cuerpo se hunde 1 px durante DIP de cada paso (la pierna mala). */
const STEP_S = 0.42;
const DIP = 0.38;

/** Cuántos puntos del anillo se encienden con `taps` toques de `needed`. */
export function tapsLit(taps: number, needed: number): number {
  return Math.max(0, Math.min(needed, taps));
}

/** Hundimiento de la cojera (0 o 1 px) en la fase `t` (segundos andando). */
export function limpDip(t: number): number {
  const k = (t % STEP_S) / STEP_S;
  return k < DIP ? 1 : 0;
}

/** Toques nuevos entre dos snapshots: solo cuentan si sigue agarrado y el contador sube. */
export function newTaps(prev: number, cur: number, grabbed: boolean): number {
  return grabbed && cur > prev ? cur - prev : 0;
}

export type PlayerFx = {
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  /** Un evento de combate que toca al jugador (soltarse, mordisco). */
  react(kind: CombatFxKind): void;
  /** Coloca el sprite en su sitio (`x`,`y` px, sin efectos) más el temblor, el empujón y la cojera. */
  apply(sprite: Phaser.GameObjects.Sprite, x: number, y: number, deltaMs: number): void;
};

export function createPlayerFx(scene: Phaser.Scene, depth: number): PlayerFx {
  const needed = CONTENT.combat.grab.taps;
  const ring = scene.add.graphics().setDepth(depth);
  const motes = createParticles(scene, 24, depth);
  let grabbed = false;
  let wounded = false;
  let taps = 0;
  let pulse = 0;
  /** Dirección hacia quien agarra (unitaria), para pegarse y para empujar al soltarse. */
  let gx = 0;
  let gy = 0;
  let shakeMs = 0;
  let shake = 1;
  let kick = 0;
  let bite = 0;
  let walk = 0;
  let lastX = Number.NaN;
  let lastY = Number.NaN;
  let pendingMotes = 0;

  return {
    onSnapshot(frame) {
      const flags = frame.playerFlags;
      const nowGrabbed = (flags & PLAYER_FLAG.grabbed) !== 0;
      wounded = (flags & PLAYER_FLAG.wounded) !== 0;
      const fresh = newTaps(taps, frame.grabTaps, nowGrabbed && grabbed);
      if (fresh > 0) {
        pulse = 1;
        pendingMotes += fresh;
      }
      taps = nowGrabbed ? frame.grabTaps : 0;
      if (nowGrabbed) {
        // Quien agarra es el zombie más cercano (está en contacto).
        const a = frame.agents;
        let best = Number.POSITIVE_INFINITY;
        for (let i = 0; i < a.count; i++) {
          const dx = (a.x[i] ?? 0) - frame.playerX;
          const dy = (a.y[i] ?? 0) - frame.playerY;
          const d = dx * dx + dy * dy;
          if (d < best && d > 1e-6) {
            best = d;
            const n = Math.sqrt(d);
            gx = dx / n;
            gy = dy / n;
          }
        }
      }
      grabbed = nowGrabbed;
    },
    react(kind) {
      if (kind === CFX.released) kick = 1;
      else if (kind === CFX.bitten) bite = BITE_S;
    },
    apply(sprite, x, y, deltaMs) {
      const dt = deltaMs / 1000;
      let ox = 0;
      let oy = 0;
      const moving = Math.abs(x - lastX) + Math.abs(y - lastY) > 0.05;
      lastX = x;
      lastY = y;
      if (grabbed) {
        shakeMs += deltaMs;
        if (shakeMs >= SHAKE_MS) {
          shakeMs = 0;
          shake = -shake;
        }
        ox = Math.round(gx * 2) + shake;
        oy = Math.round(gy * 2);
      }
      if (kick > 0) {
        kick = Math.max(0, kick - dt / KICK_S);
        ox -= Math.round(gx * KICK_PX * kick);
        oy -= Math.round(gy * KICK_PX * kick);
      }
      if (wounded && moving && !grabbed) {
        walk += dt;
        oy += limpDip(walk);
      } else walk = 0;
      sprite.setPosition(x + ox, y + oy);
      if (bite > 0) {
        bite -= dt;
        sprite.setTint(BITE_TINT);
      } else sprite.clearTint();

      for (; pendingMotes > 0; pendingMotes--) {
        motes.spawn(PARTICLE.dust, x, y + 4, 0);
        motes.spawn(PARTICLE.spark, x + gx * 4, y + gy * 4, 0);
      }
      motes.update(deltaMs);
      ring.clear();
      if (!grabbed) return;
      pulse = Math.max(0, pulse - dt * 5);
      const r = RING_R + pulse * 2;
      const lit = tapsLit(taps, needed);
      for (let k = 0; k < needed; k++) {
        const ang = -Math.PI / 2 + (k / needed) * Math.PI * 2;
        ring.fillStyle(k < lit ? 0xffe08a : 0x3a3532, k < lit ? 1 : 0.55);
        ring.fillRect(Math.round(x + Math.cos(ang) * r) - 1, Math.round(y + Math.sin(ang) * r) - 1, 2, 2);
      }
    },
  };
}
