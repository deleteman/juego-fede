// Bloque sites del guardado (v21): u16 solares · por solar (orden de siteOrder) u8 etapas terminadas · u8 avance.
// v22: además, por solar, u32 hearth (id del evento `hearth.lit` o NO_EVENT) · u32 hearthUntil (tick en que se apaga
// sin el jugador dentro). Antes de v22 el hogar carga apagado.
// Los muros no viajan: `ensureSites` los rehace al cargar desde content + etapa (ADR 0004).
import { emptySites, type Sites } from '../world/sites';
import { NO_EVENT } from '../world/world';

const PER_SITE = 10;

export function sitesBytes(s: Sites): number {
  return 2 + s.stage.length * PER_SITE;
}

export function writeSites(view: DataView, start: number, s: Sites): number {
  view.setUint16(start, s.stage.length, true);
  let o = start + 2;
  for (let k = 0; k < s.stage.length; k++, o += PER_SITE) {
    view.setUint8(o, s.stage[k] ?? 0);
    view.setUint8(o + 1, s.progress[k] ?? 0);
    view.setUint32(o + 2, s.hearth[k] ?? NO_EVENT, true);
    view.setUint32(o + 6, s.hearthUntil[k] ?? 0, true);
  }
  return o;
}

export function readSites(view: DataView, start: number, version: number): { sites: Sites; next: number } {
  const s = emptySites(view.getUint16(start, true));
  const withHearth = version >= 22;
  let o = start + 2;
  for (let k = 0; k < s.stage.length; k++, o += withHearth ? PER_SITE : 2) {
    s.stage[k] = view.getUint8(o);
    s.progress[k] = view.getUint8(o + 1);
    if (!withHearth) continue;
    s.hearth[k] = view.getUint32(o + 2, true);
    s.hearthUntil[k] = view.getUint32(o + 6, true);
  }
  return { sites: s, next: o };
}
