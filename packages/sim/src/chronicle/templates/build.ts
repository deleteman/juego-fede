// Crónica de la obra (ADR 0004): leña aportada, martillazos, etapas, la casa en pie y su hogar.
import type { Content } from '@barbecho/content';
import { SITE_EVENTS } from '../../systems/build';
import { HEARTH_EVENTS } from '../../systems/hearth';
import type { ChronicleParam, ChronicleTemplate } from '../template';

const siteName = (c: Content, k: number | undefined): ChronicleParam => ({
  key: `site.${c.siteOrder[k ?? -1] ?? 'unknown'}.name`,
});
const stageName = (c: Content, k: number | undefined, stage: number | undefined): ChronicleParam => ({
  key: `site.stage.${c.sites[c.siteOrder[k ?? -1] ?? '']?.stages[stage ?? -1]?.id ?? 'unknown'}`,
});

export const BUILD_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [SITE_EVENTS.supplied]: (e, c) => ({
    key: e.actors[2] === 0 ? 'chronicle.site.supplied.last' : 'chronicle.site.supplied',
    params: { site: siteName(c, e.actors[0]), stage: stageName(c, e.actors[0], e.actors[1]), count: e.actors[2] ?? 0 },
  }),
  [SITE_EVENTS.hit]: (e, c) => ({
    key: 'chronicle.site.hit',
    params: { site: siteName(c, e.actors[0]), stage: stageName(c, e.actors[0], e.actors[1]), count: e.actors[2] ?? 0 },
  }),
  // Con los muros, la casa empieza a cortar vista y ruido: la Crónica lo dice en lugar de «terminas las paredes».
  [SITE_EVENTS.stage]: (e, c) => ({
    key: e.actors[2] === 1 ? 'chronicle.site.walls' : 'chronicle.site.stage',
    params: { site: siteName(c, e.actors[0]), stage: stageName(c, e.actors[0], e.actors[1]) },
  }),
  [HEARTH_EVENTS.lit]: (e, c) => ({ key: 'chronicle.hearth.lit', params: { site: siteName(c, e.actors[0]) } }),
  [HEARTH_EVENTS.out]: (e, c) => ({ key: 'chronicle.hearth.out', params: { site: siteName(c, e.actors[0]) } }),
  [SITE_EVENTS.built]: (e, c) => ({
    key: 'chronicle.site.built',
    params: { site: siteName(c, e.actors[0]), stage: stageName(c, e.actors[0], e.actors[1]) },
  }),
};
