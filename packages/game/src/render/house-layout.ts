// Montaje de un solar por etapas, puro: qué pieza va dónde según content/render.json (`sites`) y qué sombra
// proyecta. Cambiar de tileset es cambiar esas piezas; aquí no se decide nada del juego.
import { CONTENT, type RenderConfig } from '@barbecho/content';
import { TILE } from '../app';
import type { ShadowCaster } from './shadows';
import { frameOf } from './sheet';

export type SiteLayer = RenderConfig['sites'][string][number][number]['layer'];

/** Una pieza lista para dibujar: frame de la hoja combinada y centro en px de mundo. */
export type PlacedPiece = {
  readonly frame: number;
  readonly x: number;
  readonly y: number;
  readonly flipX: boolean;
  readonly layer: SiteLayer;
  /** Fila de mundo desde la que se alza para la sombra (`castFrom`), o null para la de su capa. */
  readonly castFrom: number | null;
};

/** Capas que se desvanecen con el jugador dentro: lo que tapa el interior desde fuera. */
export const OUTSIDE_LAYERS: readonly SiteLayer[] = ['shell', 'roof'];

/** Capas que solo se ven con el jugador dentro: los muebles y los muros vistos desde el interior. */
export const INNER_LAYERS: readonly SiteLayer[] = ['inner'];

/** Capas que proyectan sombra: lo que se alza, salvo el interior (queda bajo el tejado). */
const CASTS: readonly SiteLayer[] = ['wall', 'shell', 'roof'];

/** Piezas del solar `k` (siteOrder) con `stage` etapas terminadas; más allá de la última, la última. */
export function sitePieces(k: number, stage: number): readonly PlacedPiece[] {
  const id = CONTENT.siteOrder[k] ?? '';
  const def = CONTENT.sites[id];
  const stages = CONTENT.render.sites[id];
  if (def === undefined || stages === undefined || stages.length === 0) return [];
  const list = stages[Math.min(stage, stages.length - 1)] ?? [];
  const [ox, oy] = def.origin;
  const out: PlacedPiece[] = [];
  // Una pieza con w×h se repite en ese rectángulo, de izquierda a derecha y de arriba abajo.
  for (const p of list) {
    const frame = frameOf(p.ref);
    for (let r = 0; r < p.h; r++)
      for (let c = 0; c < p.w; c++)
        out.push({
          frame,
          x: (ox + p.dx + c) * TILE + TILE / 2,
          y: (oy + p.dy + r) * TILE + TILE / 2,
          flipX: p.flipX,
          layer: p.layer,
          castFrom: p.castFrom === undefined ? null : oy + p.castFrom,
        });
  }
  return out;
}

/** Piezas que hay que reservar para el solar `k`: las de su etapa más cargada. */
export function maxPieces(k: number): number {
  const stages = CONTENT.render.sites[CONTENT.siteOrder[k] ?? ''] ?? [];
  return stages.reduce(
    (m, s) =>
      Math.max(
        m,
        s.reduce((n, p) => n + p.w * p.h, 0),
      ),
    0,
  );
}

/** Fila de base de los muros del solar `k`: la de delante (el patio de la huella no se alza). */
function wallBase(k: number): number {
  const def = CONTENT.sites[CONTENT.siteOrder[k] ?? ''];
  if (def === undefined) return 0;
  return def.walls.reduce((m, w) => Math.max(m, w[1]), def.origin[1]);
}

/**
 * Fila de mundo desde la que se alza la pieza: la de `castFrom`; si no la trae, un muro o un mueble desde la suya y
 * la fachada y el tejado desde la base de los muros. Lo que queda delante de esa fila (la jardinera), desde la suya.
 * De aquí salen su sombra y su orden por Y.
 */
export function riseRow(p: PlacedPiece, baseY: number): number {
  const y = (p.y - TILE / 2) / TILE;
  const own = p.castFrom ?? (p.layer === 'wall' || p.layer === 'inner' ? y : baseY);
  return Math.max(own, y);
}

/** Fila desde la que se alza cada pieza del solar `k` en su etapa, en el orden de `sitePieces`. */
export function siteRiseRows(k: number, stage: number): number[] {
  const baseY = wallBase(k);
  return sitePieces(k, stage).map((p) => riseRow(p, baseY));
}

/**
 * Sombras del solar `k` en su etapa: cada pieza de muro, fachada o tejado proyecta su silueta desde la fila de base
 * de los muros (la de delante; el patio de la huella no se alza), tantas filas más lejos como esté por encima. El
 * suelo y los muebles no proyectan.
 */
export function siteCasters(k: number, stage: number): ShadowCaster[] {
  if (CONTENT.sites[CONTENT.siteOrder[k] ?? ''] === undefined) return [];
  const baseY = wallBase(k);
  return sitePieces(k, stage)
    .filter((p) => CASTS.includes(p.layer))
    .map((p) => {
      const x = (p.x - TILE / 2) / TILE;
      const y = (p.y - TILE / 2) / TILE;
      const base = riseRow(p, baseY);
      return { frame: p.frame, x, y: base, row: base - y, flipX: p.flipX };
    });
}
