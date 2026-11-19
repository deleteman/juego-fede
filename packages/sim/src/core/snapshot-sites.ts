// Bloque de solares del snapshot (v13), tras los campos: por solar de content (siteOrder), hasta MAX_SITE_VIEWS.
// Cabecera u8 cuántos; por solar: stage u8 (etapas terminadas; = stages.length en pie) · progress u8 (golpes dados
// en la etapa en curso). El render monta la casa con esto; qué etapa toca lo decide la sim.
import type { World } from '../world/world';

export const MAX_SITE_VIEWS = 8;
const ENTRY = 2;
export const SITES_BYTES = 1 + MAX_SITE_VIEWS * ENTRY;

export type SiteView = {
  count: number;
  readonly stage: Uint8Array;
  readonly progress: Uint8Array;
};

export function createSiteView(): SiteView {
  return { count: 0, stage: new Uint8Array(MAX_SITE_VIEWS), progress: new Uint8Array(MAX_SITE_VIEWS) };
}

export function copySiteView(from: SiteView, to: SiteView): void {
  to.count = from.count;
  to.stage.set(from.stage);
  to.progress.set(from.progress);
}

export function writeSites(view: DataView, start: number, world: World): void {
  const s = world.sites;
  const n = Math.min(s.stage.length, MAX_SITE_VIEWS);
  view.setUint8(start, n);
  for (let k = 0, o = start + 1; k < n; k++, o += ENTRY) {
    view.setUint8(o, s.stage[k] ?? 0);
    view.setUint8(o + 1, s.progress[k] ?? 0);
  }
}

export function readSites(view: DataView, start: number, out: SiteView): void {
  const n = Math.min(view.getUint8(start), MAX_SITE_VIEWS);
  out.count = n;
  for (let k = 0, o = start + 1; k < n; k++, o += ENTRY) {
    out.stage[k] = view.getUint8(o);
    out.progress[k] = view.getUint8(o + 1);
  }
}
