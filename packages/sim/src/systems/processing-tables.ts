// Ids ordenados de estaciones y recetas: índices que llevan los eventos. Una vez por bundle.
import type { Content } from '@barbecho/content';

export type ProcessingTables = { readonly stationOrder: readonly string[]; readonly recipeOrder: readonly string[] };

const cache = new WeakMap<Content, ProcessingTables>();

export function processingTables(content: Content): ProcessingTables {
  let t = cache.get(content);
  if (t === undefined) {
    t = { stationOrder: Object.keys(content.stations).sort(), recipeOrder: Object.keys(content.recipes).sort() };
    cache.set(content, t);
  }
  return t;
}
