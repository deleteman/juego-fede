// Proyectiles en vuelo, leídos del snapshot (la sim decide dónde y cuándo caen; aquí solo se dibujan).
// La piedra del tirachinas va recta, baja, con estela `trace_01_rotated`; el petardo (arma lanzada) sube en
// parábola con una mecha encendida y su sombra se queda en el suelo. Una Graphics para cuerpos, otra para
// sombras y un pool de estelas: nada se crea por frame.
import { CONTENT } from '@barbecho/content';
import type { ProjectileView } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../../app';
import { SHADOW_ALPHA, SHADOW_SQUASH } from '../shadows';
import { fxKey } from './combat-fx';

/** Altura de la parábola por tile recorrido y su tope, en px. */
const ARC_PER_TILE = 3;
const ARC_MAX = 22;
/** La piedra vuela casi a ras: altura fija en px. */
const STONE_HEIGHT = 4;
const MAX = 8;

/** Lanzadas en parábola (el arma misma vuela) frente a disparadas en línea. */
const LOBBED: readonly boolean[] = CONTENT.weaponOrder.map((id) => CONTENT.weapons[id]?.delivery === 'thrown');

export type FlightPoint = { x: number; y: number; h: number; dirX: number; dirY: number };

/**
 * Punto de la fila `i` en el tick fraccionario `tick`, en px de mundo: `x`,`y` sobre el suelo, `h` altura.
 * false si aún no ha salido o ya ha caído.
 */
export function flightPoint(v: ProjectileView, i: number, tick: number, out: FlightPoint): boolean {
  const launch = v.launch[i] ?? 0;
  const land = v.land[i] ?? 0;
  if (tick < launch || tick > land || land <= launch) return false;
  const t = (tick - launch) / (land - launch);
  const fx = v.fromX[i] ?? 0;
  const fy = v.fromY[i] ?? 0;
  const dx = (v.toX[i] ?? 0) - fx;
  const dy = (v.toY[i] ?? 0) - fy;
  out.x = (fx + dx * t) * TILE + TILE / 2;
  out.y = (fy + dy * t) * TILE + TILE / 2;
  const len = Math.sqrt(dx * dx + dy * dy);
  out.dirX = len > 0 ? dx / len : 1;
  out.dirY = len > 0 ? dy / len : 0;
  const lobbed = LOBBED[v.weapon[i] ?? 0] ?? false;
  out.h = lobbed ? 4 * Math.min(ARC_MAX, len * ARC_PER_TILE) * t * (1 - t) : STONE_HEIGHT;
  return true;
}

export type ProjectileFx = {
  /** Dibuja lo que vuela en `latest` en el tick interpolado `tick`. */
  draw(latest: ProjectileView, tick: number): void;
  /**
   * Punto exacto (px) donde cae lo último visto en vuelo hacia `tile`: el evento de caída solo trae el tile y
   * el efecto no debe saltar al centro. false si no se vio volar (se usa el centro del tile).
   */
  landing(tile: number, out: { x: number; y: number }): boolean;
};

export function createProjectileFx(scene: Phaser.Scene, depth: number, shadowDepth: number): ProjectileFx {
  const bodies = scene.add.graphics().setDepth(depth);
  const shadows = scene.add.graphics().setDepth(shadowDepth);
  const trails: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < MAX; i++)
    trails.push(
      scene.add
        .image(0, 0, fxKey('trace_01_rotated'))
        .setDepth(depth)
        .setOrigin(1, 0.5)
        .setScale(0.45, 0.2)
        .setAlpha(0.95)
        .setTint(0xffffff)
        .setVisible(false),
    );
  const p: FlightPoint = { x: 0, y: 0, h: 0, dirX: 1, dirY: 0 };
  let shown = 0;
  // Destinos vistos hace poco (anillo): tile y punto exacto en px, por (salida, arma).
  const seenLaunch = new Float64Array(MAX).fill(-1);
  const seenWeapon = new Uint8Array(MAX);
  const seenTile = new Int32Array(MAX).fill(-1);
  const seenX = new Float32Array(MAX);
  const seenY = new Float32Array(MAX);
  let seenNext = 0;
  const width = CONTENT.terrain.width;
  const remember = (v: ProjectileView, i: number): void => {
    const launch = v.launch[i] ?? 0;
    const weapon = v.weapon[i] ?? 0;
    for (let k = 0; k < MAX; k++) if (seenLaunch[k] === launch && seenWeapon[k] === weapon) return;
    const tx = v.toX[i] ?? 0;
    const ty = v.toY[i] ?? 0;
    seenLaunch[seenNext] = launch;
    seenWeapon[seenNext] = weapon;
    seenTile[seenNext] = Math.floor(ty) * width + Math.floor(tx);
    seenX[seenNext] = tx * TILE + TILE / 2;
    seenY[seenNext] = ty * TILE + TILE / 2;
    seenNext = (seenNext + 1) % MAX;
  };

  return {
    draw(latest, tick) {
      bodies.clear();
      shadows.clear();
      let used = 0;
      let lit = 0;
      for (let i = 0; i < latest.count && used < MAX; i++) {
        remember(latest, i);
        if (!flightPoint(latest, i, tick, p)) continue;
        const lobbed = LOBBED[latest.weapon[i] ?? 0] ?? false;
        const r = lobbed ? 2.5 : 1.8;
        // Sombra: la silueta del proyectil aplastada en el suelo, más pequeña cuanto más alto va.
        const k = Math.max(0.4, 1 - p.h / (ARC_MAX * 1.5));
        shadows
          .fillStyle(0x000000, SHADOW_ALPHA)
          .fillEllipse(p.x, p.y + 2, Math.max(7, r * 3.5 * k), Math.max(7, r * 3.5 * k) * SHADOW_SQUASH);
        const y = p.y - p.h;
        if (lobbed) {
          // Petardo: cartucho rojo con la mecha encendida.
          const bx = Math.round(p.x);
          const by = Math.round(y);
          bodies.fillStyle(0x3a1a14, 1).fillRect(bx - 2, by - 3, 5, 7); // contorno: se lee sobre hierba y tierra
          bodies.fillStyle(0xe8402e, 1).fillRect(bx - 1, by - 2, 3, 5);
          bodies.fillStyle(0x3a1a14, 1).fillRect(bx - 1, by - 7, 4, 4);
          bodies.fillStyle(0xfff080, 1).fillRect(bx, by - 6, 2, 2); // mecha encendida
        } else {
          bodies.fillStyle(0x2e2a26, 1).fillCircle(p.x, y, r + 1); // contorno
          bodies.fillStyle(0xcfc8b8, 1).fillCircle(p.x, y, r);
          const trail = trails[lit++];
          if (trail !== undefined) trail.setPosition(p.x, y).setRotation(Math.atan2(p.dirY, p.dirX)).setVisible(true);
        }
        used++;
      }
      for (let i = lit; i < shown; i++) trails[i]?.setVisible(false);
      shown = lit;
    },
    landing(tile, out) {
      // Del más reciente al más viejo.
      for (let n = 1; n <= MAX; n++) {
        const k = (seenNext - n + MAX) % MAX;
        if (seenTile[k] !== tile) continue;
        out.x = seenX[k] ?? 0;
        out.y = seenY[k] ?? 0;
        seenTile[k] = -1; // cada caída usa su punto una vez
        return true;
      }
      return false;
    },
  };
}
