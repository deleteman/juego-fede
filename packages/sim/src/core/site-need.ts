// Cuánto material le falta a la etapa en curso del solar en (x, y), leído del snapshot: lo que el botón «Levantar»
// pide aún antes de empezar a golpear (systems/build gasta una unidad por pulsación hasta `wood`). Puro, para la UI.
import type { Content } from '@barbecho/content';
import { isBuilt, NO_SITE, siteAtTile, siteDef } from '../world/sites';
import type { SnapshotFrame } from './snapshot';

export type SiteNeed = { readonly item: string; readonly need: number };

/** Objeto y unidades que faltan; null si no hay solar, ya está en pie o la etapa solo pide golpes. */
export function siteNeed(frame: Readonly<SnapshotFrame>, content: Content, x: number, y: number): SiteNeed | null {
  const k = siteAtTile(content, x, y);
  if (k === NO_SITE) return null;
  const def = siteDef(content, k);
  const stage = frame.sites.stage[k] ?? 0;
  if (def === undefined || isBuilt(def, stage)) return null;
  const need = (def.stages[stage]?.wood ?? 0) - (frame.sites.progress[k] ?? 0);
  return need > 0 ? { item: def.item, need } : null;
}
