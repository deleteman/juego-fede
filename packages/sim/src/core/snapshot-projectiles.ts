// Bloque de proyectiles del snapshot (v9), tras los agentes: lo que está en vuelo, hasta MAX_PROJECTILE_VIEWS.
// Cabecera u8 en vuelo; por proyectil: weapon u8 (índice en weaponOrder) · fromX f32 · fromY f32 · toX f32 ·
// toY f32 · launch u32 · land u32. El render interpola la posición con el tick del snapshot.
import type { World } from '../world/world';

export const MAX_PROJECTILE_VIEWS = 8;
const ENTRY = 25;
export const PROJECTILES_BYTES = 1 + MAX_PROJECTILE_VIEWS * ENTRY;

export type ProjectileView = {
  count: number;
  readonly weapon: Uint8Array;
  readonly fromX: Float32Array;
  readonly fromY: Float32Array;
  readonly toX: Float32Array;
  readonly toY: Float32Array;
  readonly launch: Uint32Array;
  readonly land: Uint32Array;
};

export function createProjectileView(): ProjectileView {
  return {
    count: 0,
    weapon: new Uint8Array(MAX_PROJECTILE_VIEWS),
    fromX: new Float32Array(MAX_PROJECTILE_VIEWS),
    fromY: new Float32Array(MAX_PROJECTILE_VIEWS),
    toX: new Float32Array(MAX_PROJECTILE_VIEWS),
    toY: new Float32Array(MAX_PROJECTILE_VIEWS),
    launch: new Uint32Array(MAX_PROJECTILE_VIEWS),
    land: new Uint32Array(MAX_PROJECTILE_VIEWS),
  };
}

export function copyProjectileView(from: ProjectileView, to: ProjectileView): void {
  to.count = from.count;
  to.weapon.set(from.weapon);
  to.fromX.set(from.fromX);
  to.fromY.set(from.fromY);
  to.toX.set(from.toX);
  to.toY.set(from.toY);
  to.launch.set(from.launch);
  to.land.set(from.land);
}

export function writeProjectiles(view: DataView, start: number, world: World): void {
  const p = world.projectiles;
  const n = Math.min(p.count, MAX_PROJECTILE_VIEWS);
  view.setUint8(start, n);
  for (let i = 0, o = start + 1; i < n; i++, o += ENTRY) {
    view.setUint8(o, p.weapon[i] ?? 0);
    view.setFloat32(o + 1, p.fromX[i] ?? 0, true);
    view.setFloat32(o + 5, p.fromY[i] ?? 0, true);
    view.setFloat32(o + 9, p.toX[i] ?? 0, true);
    view.setFloat32(o + 13, p.toY[i] ?? 0, true);
    view.setUint32(o + 17, p.launch[i] ?? 0, true);
    view.setUint32(o + 21, p.land[i] ?? 0, true);
  }
}

export function readProjectiles(view: DataView, start: number, out: ProjectileView): void {
  const n = Math.min(view.getUint8(start), MAX_PROJECTILE_VIEWS);
  out.count = n;
  for (let i = 0, o = start + 1; i < n; i++, o += ENTRY) {
    out.weapon[i] = view.getUint8(o);
    out.fromX[i] = view.getFloat32(o + 1, true);
    out.fromY[i] = view.getFloat32(o + 5, true);
    out.toX[i] = view.getFloat32(o + 9, true);
    out.toY[i] = view.getFloat32(o + 13, true);
    out.launch[i] = view.getUint32(o + 17, true);
    out.land[i] = view.getUint32(o + 21, true);
  }
}
