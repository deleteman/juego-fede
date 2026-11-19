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
};

/** Piezas del solar `k` (siteOrder) con `stage` etapas terminadas; más allá de la última, la última. */
export function sitePieces(k: number, stage: number): readonly PlacedPiece[] {
  const id = CONTENT.siteOrder[k] ?? '';
  const def = CONTENT.sites[id];
  const stages = CONTENT.render.sites[id];
  if (def === undefined || stages === undefined || stages.length === 0) return [];
  const list = stages[Math.min(stage, stages.length - 1)] ?? [];
  const [ox, oy] = def.origin;
  return list.map((p) => ({
    frame: frameOf(p.ref),
    x: (ox + p.dx) * TILE + TILE / 2,
    y: (oy + p.dy) * TILE + TILE / 2,
    flipX: p.flipX,
    layer: p.layer,
  }));
}

/** Piezas que hay que reservar para el solar `k`: las de su etapa más cargada. */
export function maxPieces(k: number): number {
  const stages = CONTENT.render.sites[CONTENT.siteOrder[k] ?? ''] ?? [];
  return stages.reduce((m, s) => Math.max(m, s.length), 0);
}

/**
 * Sombras del solar `k` en su etapa: cada pieza de muro o tejado proyecta su silueta desde la fila de base de los
 * muros (la de delante; el zócalo de la huella no se alza), tantas filas más lejos como esté por encima. El suelo no
 * proyecta.
 */
export function siteCasters(k: number, stage: number): ShadowCaster[] {
  const def = CONTENT.sites[CONTENT.siteOrder[k] ?? ''];
  if (def === undefined) return [];
  const baseY = def.walls.reduce((m, w) => Math.max(m, w[1]), def.origin[1]);
  return sitePieces(k, stage)
    .filter((p) => p.layer !== 'floor')
    .map((p) => {
      const x = (p.x - TILE / 2) / TILE;
      const y = (p.y - TILE / 2) / TILE;
      return { frame: p.frame, x, y: baseY, row: baseY - y, flipX: p.flipX };
    });
}
