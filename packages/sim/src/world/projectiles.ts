// Proyectiles en vuelo: lo que el jugador ha disparado o lanzado y aún no ha caído (ADR 0002: se guarda).
// Struct of arrays de capacidad fija (`combat.maxProjectiles`); al caer, swap-remove (nadie guarda su fila).
import type { Content } from '@barbecho/content';

export type Projectiles = {
  /** Arma: índice en `weaponOrder`. */
  weapon: Uint8Array;
  /** Desde dónde sale y dónde cae, en tiles. */
  fromX: Float64Array;
  fromY: Float64Array;
  toX: Float64Array;
  toY: Float64Array;
  /** Tick en que sale y tick en que cae. */
  launch: Uint32Array;
  land: Uint32Array;
  /** Id del `combat.thrown` que lo lanzó: causa de la caída. */
  cause: Uint32Array;
  /** Filas en vuelo (las primeras `count`). */
  count: number;
};

export function emptyProjectiles(cap: number): Projectiles {
  return {
    weapon: new Uint8Array(cap),
    fromX: new Float64Array(cap),
    fromY: new Float64Array(cap),
    toX: new Float64Array(cap),
    toY: new Float64Array(cap),
    launch: new Uint32Array(cap),
    land: new Uint32Array(cap),
    cause: new Uint32Array(cap),
    count: 0,
  };
}

export function createProjectiles(content: Pick<Content, 'combat'>): Projectiles {
  return emptyProjectiles(content.combat.maxProjectiles);
}

/** Capacidad de la tabla. */
export function projectileCap(p: Projectiles): number {
  return p.weapon.length;
}

/** Copia la fila `from` sobre `to`. */
function copyRow(p: Projectiles, from: number, to: number): void {
  p.weapon[to] = p.weapon[from] ?? 0;
  p.fromX[to] = p.fromX[from] ?? 0;
  p.fromY[to] = p.fromY[from] ?? 0;
  p.toX[to] = p.toX[from] ?? 0;
  p.toY[to] = p.toY[from] ?? 0;
  p.launch[to] = p.launch[from] ?? 0;
  p.land[to] = p.land[from] ?? 0;
  p.cause[to] = p.cause[from] ?? 0;
}

/** Quita la fila `i` moviendo la última a su sitio. */
export function removeProjectile(p: Projectiles, i: number): void {
  const last = p.count - 1;
  if (i !== last) copyRow(p, last, i);
  p.count = last;
}

/** Guardados anteriores a los proyectiles (o con otra capacidad): ajusta la tabla al contenido. */
export function ensureProjectiles(p: Projectiles, content: Pick<Content, 'combat'>): void {
  const cap = Math.max(content.combat.maxProjectiles, p.count);
  if (projectileCap(p) === cap) return;
  const next = emptyProjectiles(cap);
  for (let i = 0; i < p.count; i++) {
    next.weapon[i] = p.weapon[i] ?? 0;
    next.fromX[i] = p.fromX[i] ?? 0;
    next.fromY[i] = p.fromY[i] ?? 0;
    next.toX[i] = p.toX[i] ?? 0;
    next.toY[i] = p.toY[i] ?? 0;
    next.launch[i] = p.launch[i] ?? 0;
    next.land[i] = p.land[i] ?? 0;
    next.cause[i] = p.cause[i] ?? 0;
  }
  p.weapon = next.weapon;
  p.fromX = next.fromX;
  p.fromY = next.fromY;
  p.toX = next.toX;
  p.toY = next.toY;
  p.launch = next.launch;
  p.land = next.land;
  p.cause = next.cause;
}
