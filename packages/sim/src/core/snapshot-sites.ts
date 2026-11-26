// Bloque de solares del snapshot (v14), tras los campos: por solar de content (siteOrder), hasta MAX_SITE_VIEWS.
// Cabecera u8 cuántos · u8 solar en cuyo interior está el jugador (NO_INSIDE si ninguno); por solar: stage u8 (etapas terminadas; = stages.length en pie) · progress u8 (golpes dados
// en la etapa en curso) · hearth u8 (1 = el hogar arde: ventana encendida y humo; v15). El render monta la casa con esto; qué etapa toca lo decide la sim.
import type { Content } from '@barbecho/content';
import { insideSite } from '../world/sites';
import { NO_EVENT, type World } from '../world/world';

export const MAX_SITE_VIEWS = 8;
/** `inside` cuando el jugador no está dentro de ningún solar con muros. */
export const NO_INSIDE = 255;
const HEAD = 2;
const ENTRY = 3;
export const SITES_BYTES = HEAD + MAX_SITE_VIEWS * ENTRY;

export type SiteView = {
  count: number;
  /** Solar (siteOrder) en cuyo interior está el jugador, o NO_INSIDE; lo decide la sim. */
  inside: number;
  readonly stage: Uint8Array;
  readonly progress: Uint8Array;
  /** 1 si el hogar del solar arde. */
  readonly hearth: Uint8Array;
};

export function createSiteView(): SiteView {
  return {
    count: 0,
    inside: NO_INSIDE,
    stage: new Uint8Array(MAX_SITE_VIEWS),
    progress: new Uint8Array(MAX_SITE_VIEWS),
    hearth: new Uint8Array(MAX_SITE_VIEWS),
  };
}

export function copySiteView(from: SiteView, to: SiteView): void {
  to.count = from.count;
  to.inside = from.inside;
  to.stage.set(from.stage);
  to.progress.set(from.progress);
  to.hearth.set(from.hearth);
}

export function writeSites(view: DataView, start: number, world: World, content: Content): void {
  const s = world.sites;
  const n = Math.min(s.stage.length, MAX_SITE_VIEWS);
  const inside = insideSite(s, content, Math.floor(world.player.x), Math.floor(world.player.y));
  view.setUint8(start, n);
  view.setUint8(start + 1, inside >= 0 && inside < n ? inside : NO_INSIDE);
  for (let k = 0, o = start + HEAD; k < n; k++, o += ENTRY) {
    view.setUint8(o, s.stage[k] ?? 0);
    view.setUint8(o + 1, s.progress[k] ?? 0);
    view.setUint8(o + 2, (s.hearth[k] ?? NO_EVENT) === NO_EVENT ? 0 : 1);
  }
}

export function readSites(view: DataView, start: number, out: SiteView): void {
  const n = Math.min(view.getUint8(start), MAX_SITE_VIEWS);
  out.count = n;
  out.inside = view.getUint8(start + 1);
  for (let k = 0, o = start + HEAD; k < n; k++, o += ENTRY) {
    out.stage[k] = view.getUint8(o);
    out.progress[k] = view.getUint8(o + 1);
    out.hearth[k] = view.getUint8(o + 2);
  }
}
