// Solares (ADR 0004): por solar de content (siteOrder) solo se guardan las etapas terminadas y el avance de la
// etapa en curso. Los muros alzados se derivan de content + stage y se estampan en `trees.built`.
import type { Content } from '@barbecho/content';
import { invalidateTreeLayers, SUB, type Trees } from './trees';
import { NO_EVENT } from './world';

type SiteContent = Pick<Content, 'sites' | 'siteOrder' | 'terrain'>;
export type SiteDef = Content['sites'][string];

export type Sites = {
  /** Etapas terminadas por solar; = stages.length cuando está en pie. */
  stage: Uint8Array;
  /** Golpes dados en la etapa en curso: los primeros `wood` aportan leña, el resto martillan. */
  progress: Uint8Array;
  /** Id del evento `hearth.lit` del hogar encendido (la causa de su luz), o NO_EVENT si está apagado. */
  hearth: Uint32Array;
  /** Tick en que se apaga el hogar encendido si el jugador no vuelve a entrar (las brasas tras salir). */
  hearthUntil: Uint32Array;
};

export const NO_SITE = -1;

export function emptySites(count: number): Sites {
  return {
    stage: new Uint8Array(count),
    progress: new Uint8Array(count),
    hearth: new Uint32Array(count).fill(NO_EVENT),
    hearthUntil: new Uint32Array(count),
  };
}

export function createSites(content: Pick<Content, 'siteOrder'>): Sites {
  return emptySites(content.siteOrder.length);
}

/** Guardados anteriores a v21 cargan 0 solares: empiezan todos en ruina. Estampa los muros alzados. */
export function ensureSites(s: Sites, trees: Trees, content: SiteContent): void {
  const n = content.siteOrder.length;
  if (s.stage.length !== n) {
    const old = s;
    const fresh = emptySites(n);
    for (let k = 0; k < Math.min(n, old.stage.length); k++) {
      fresh.stage[k] = old.stage[k] ?? 0;
      fresh.progress[k] = old.progress[k] ?? 0;
      fresh.hearth[k] = old.hearth[k] ?? NO_EVENT;
      fresh.hearthUntil[k] = old.hearthUntil[k] ?? 0;
    }
    Object.assign(s, fresh);
  }
  stampWalls(s, trees, content);
}

export function siteDef(content: SiteContent, k: number): SiteDef | undefined {
  return content.sites[content.siteOrder[k] ?? ''];
}

/** true si los muros del solar ya cortan vista y sonido (terminada la etapa `wallsAfter`). */
export function wallsUp(def: SiteDef, stage: number): boolean {
  // Bucle y no `findIndex`: el hogar lo llama cada tick de noche y el closure asignaría en cada llamada.
  for (let i = 0; i < def.stages.length; i++) if (def.stages[i]?.id === def.wallsAfter) return stage > i;
  return stage > -1;
}

export function isBuilt(def: SiteDef, stage: number): boolean {
  return stage >= def.stages.length;
}

/** Índice del solar cuya huella contiene el tile (x, y), o NO_SITE. */
export function siteAtTile(content: SiteContent, x: number, y: number): number {
  for (let k = 0; k < content.siteOrder.length; k++) {
    const d = siteDef(content, k);
    if (d === undefined) continue;
    const [ox, oy] = d.origin;
    if (x >= ox && y >= oy && x < ox + d.size[0] && y < oy + d.size[1]) return k;
  }
  return NO_SITE;
}

/** Solar con refugio cuya cama queda a `farm.reach` de (x, y), o NO_SITE. Lo usan rest y el botón contextual. */
export function shelterAt(content: Pick<Content, 'sites' | 'siteOrder' | 'farm'>, x: number, y: number): number {
  for (let k = 0; k < content.siteOrder.length; k++) {
    const d = content.sites[content.siteOrder[k] ?? ''];
    if (d?.shelter !== true) continue;
    const dx = x - d.bed[0];
    const dy = y - d.bed[1];
    if (dx * dx + dy * dy <= content.farm.reach * content.farm.reach) return k;
  }
  return NO_SITE;
}

/**
 * Solar con los muros alzados en cuyo interior está el tile (tx, ty), o NO_SITE. Sin muros no hay «dentro»: la
 * ruina se ve desde fuera. El render lo usa para desvanecer el tejado y la fachada.
 */
export function insideSite(s: Pick<Sites, 'stage'>, content: SiteContent, tx: number, ty: number): number {
  for (let k = 0; k < s.stage.length; k++) {
    const d = siteDef(content, k);
    if (d === undefined || !wallsUp(d, s.stage[k] ?? 0)) continue;
    const [ix, iy, iw, ih] = d.interior;
    if (tx >= ix && ty >= iy && tx < ix + iw && ty < iy + ih) return k;
  }
  return NO_SITE;
}

/**
 * true si un muro alzado separa las casillas a y b: una está dentro de un solar con muros y la otra no. La puerta es
 * umbral (no separa). Lo usan el golpe de la sim y el botón contextual, así nunca se ofrece un golpe que se rechaza.
 */
export function apartBySite(
  s: Pick<Sites, 'stage'>,
  content: SiteContent,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const a = insideSite(s, content, ax, ay);
  const b = insideSite(s, content, bx, by);
  if (a === b) return false;
  for (let k = 0; k < content.siteOrder.length; k++) {
    const d = siteDef(content, k);
    if (d === undefined) continue;
    const [dx, dy] = d.door;
    if ((ax === dx && ay === dy) || (bx === dx && by === dy)) return false;
  }
  return true;
}

/**
 * Valores de `trees.built`: muro (choca con todos, corta vista y sonido), puerta cerrada (choca con los zombies; el
 * jugador la abre) y sólido de la etapa (muñón, roca, tronco tirado, mueble: choca con todos y no corta nada).
 */
export const BUILT_WALL = 1;
export const BUILT_DOOR = 2;
export const BUILT_SOLID = 3;

/**
 * Rehace `trees.built` desde las etapas (los sólidos de la etapa y, alzados, los muros encima) y tira la caché de capas vivas (blocked cambia). Con el solar en pie la
 * puerta queda cerrada: corta vista y sonido como un muro y no deja pasar a los zombies.
 */
export function stampWalls(s: Sites, trees: Trees, content: SiteContent): void {
  trees.built.fill(0);
  trees.builtBox.fill(0);
  const w = trees.width;
  const full = (i: number): void => trees.builtBox.set([0, 0, SUB, SUB], i * 4); // muro y puerta: la casilla entera
  for (let k = 0; k < s.stage.length; k++) {
    const d = siteDef(content, k);
    const stage = s.stage[k] ?? 0;
    if (d === undefined) continue;
    for (const [x, y, x0, y0, x1, y1] of d.solids[Math.min(stage, d.solids.length - 1)] ?? []) {
      if (x >= w || y >= trees.height) continue;
      const i = y * w + x;
      trees.built[i] = BUILT_SOLID;
      trees.builtBox.set([x0, y0, x1, y1], i * 4);
    }
    if (!wallsUp(d, stage)) continue;
    for (const [x, y] of d.walls) {
      if (x >= w || y >= trees.height) continue;
      trees.built[y * w + x] = BUILT_WALL;
      full(y * w + x);
    }
    const [dx, dy] = d.door;
    if (isBuilt(d, stage) && dx < w && dy < trees.height) {
      trees.built[dy * w + dx] = BUILT_DOOR;
      full(dy * w + dx);
    }
  }
  invalidateTreeLayers(trees);
}
