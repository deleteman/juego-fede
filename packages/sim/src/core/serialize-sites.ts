// Bloque sites del guardado (v21): u16 solares · por solar (orden de siteOrder) u8 etapas terminadas · u8 avance.
// Los muros no viajan: `ensureSites` los rehace al cargar desde content + etapa (ADR 0004).
import { emptySites, type Sites } from '../world/sites';

export function sitesBytes(s: Sites): number {
  return 2 + s.stage.length * 2;
}

export function writeSites(view: DataView, start: number, s: Sites): number {
  view.setUint16(start, s.stage.length, true);
  let o = start + 2;
  for (let k = 0; k < s.stage.length; k++, o += 2) {
    view.setUint8(o, s.stage[k] ?? 0);
    view.setUint8(o + 1, s.progress[k] ?? 0);
  }
  return o;
}

export function readSites(view: DataView, start: number): { sites: Sites; next: number } {
  const s = emptySites(view.getUint16(start, true));
  let o = start + 2;
  for (let k = 0; k < s.stage.length; k++, o += 2) {
    s.stage[k] = view.getUint8(o);
    s.progress[k] = view.getUint8(o + 1);
  }
  return { sites: s, next: o };
}
