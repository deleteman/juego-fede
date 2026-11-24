// Capas vivas del terreno: golpes de hacha, lo que deja libre un árbol talado (2.6e2), los muros alzados (2.7e1)
// y lo que choca (2.7e2d): muros, sólidos de la etapa de cada solar y troncos en pie.
// El World solo guarda `chopped` (es lo que se serializa); las capas que cambian al talar (blocked, sombra,
// evaporación, lo despejado) son derivadas: viven en una caché por Trees y se rehacen desde content + chopped.
import type { Content } from '@barbecho/content';

type TreeContent = Pick<Content, 'terrain' | 'structures' | 'treeOrder' | 'farm'>;

export type Trees = {
  width: number;
  height: number;
  /** Golpes de hacha recibidos por la base de cada árbol; llega a `fell.hits` al caer. */
  chopped: Uint8Array;
  /**
   * 1 = muro alzado de un solar, 2 = puerta cerrada, 3 = sólido de la etapa (muñón, roca, mueble: choca pero no corta
   * vista ni sonido). Derivado de sites, no se guarda; ver world/sites.ts y ADR 0004.
   */
  built: Uint8Array;
};

/** Capas derivadas del terreno con los árboles talados quitados. */
export type TreeLayers = {
  readonly width: number;
  readonly height: number;
  /** 1 = tile que ocupaba un árbol talado (base o copa): ya no bloquea, ni tapa, ni es madera. */
  readonly cleared: Uint8Array;
  /** terrain.blocked sin los tiles despejados y con los muros alzados: lo que leen la visión, el sonido y los zombies. */
  readonly blocked: Uint8Array;
  /** Lo que choca: SOLID_ALL (muros, sólidos de la etapa, troncos en pie), SOLID_ZOMBIES (puerta cerrada) o 0. */
  readonly solid: Uint8Array;
  /** Sombra de los árboles en pie, en [0, 1]. */
  readonly shade: Float32Array;
  /** 1 − sombra · farm.shadeEvaporation: cuánto evapora cada tile respecto a pleno sol. */
  readonly evapFactor: Float32Array;
  readonly content: TreeContent;
};

/** Valores de `TreeLayers.solid`: choca con el jugador y los zombies, o solo con los zombies (la puerta cerrada). */
export const SOLID_ALL = 1;
export const SOLID_ZOMBIES = 2;

export function emptyTrees(width: number, height: number): Trees {
  return { width, height, chopped: new Uint8Array(width * height), built: new Uint8Array(width * height) };
}

export function createTrees(content: Pick<Content, 'terrain'>): Trees {
  return emptyTrees(content.terrain.width, content.terrain.height);
}

/** Guardados anteriores a v19 cargan 0×0: empiezan sin golpes al ligarlos a content. */
export function ensureTrees(t: Trees, content: Pick<Content, 'terrain'>): void {
  const { width, height } = content.terrain;
  if (t.width === width && t.height === height) return;
  Object.assign(t, emptyTrees(width, height));
}

const cache = new WeakMap<Trees, TreeLayers>();

/** Capas vivas de `trees`; la primera vez (o con otro content) las rehace desde content + chopped. */
export function treeLayers(trees: Trees, content: TreeContent): TreeLayers {
  const hit = cache.get(trees);
  if (hit !== undefined && hit.content === content && hit.width === trees.width) return hit;
  const n = trees.width * trees.height;
  const layers: TreeLayers = {
    width: trees.width,
    height: trees.height,
    cleared: new Uint8Array(n),
    blocked: new Uint8Array(n),
    solid: new Uint8Array(n),
    shade: new Float32Array(n),
    evapFactor: new Float32Array(n),
    content,
  };
  const { blocked, shade } = content.terrain;
  const k = content.farm.shadeEvaporation;
  for (let i = 0; i < n; i++) {
    const b = trees.built[i] ?? 0;
    layers.blocked[i] = (blocked[i] ?? 0) === 1 || b === 1 || b === 2 ? 1 : 0;
    layers.solid[i] = b === 2 ? SOLID_ZOMBIES : b !== 0 || treeAt(content, i)?.trunk === true ? SOLID_ALL : 0;
    layers.shade[i] = shade[i] ?? 0;
    layers.evapFactor[i] = 1 - (shade[i] ?? 0) * k;
  }
  for (let i = 0; i < n; i++) {
    const s = treeAt(content, i);
    if (s?.fell !== undefined && (trees.chopped[i] ?? 0) >= s.fell.hits) clearTree(layers, content, i);
  }
  cache.set(trees, layers);
  return layers;
}

/** Tira las capas vivas de `trees`: la próxima `treeLayers` las rehace (p. ej. al alzar o tirar muros). */
export function invalidateTreeLayers(trees: Trees): void {
  cache.delete(trees);
}

/** Estructura del árbol cuya base es `i`, o undefined si ahí no hay árbol. */
export function treeAt(content: TreeContent, i: number): Content['structures'][string] | undefined {
  const k = content.terrain.tree[i] ?? 0;
  return k === 0 ? undefined : content.structures[content.treeOrder[k - 1] ?? ''];
}

/** Golpes que le quedan al árbol de base `i` (0 si no hay árbol o ya cayó). */
export function hitsLeft(trees: Trees, content: TreeContent, i: number): number {
  const s = treeAt(content, i);
  if (s?.fell === undefined) return 0;
  return Math.max(0, s.fell.hits - (trees.chopped[i] ?? 0));
}

/** Despeja la base `i` y su copa (y la casilla de su tronco) (las `over` filas de encima) y recalcula la sombra alrededor. */
export function clearTree(layers: TreeLayers, content: TreeContent, i: number): void {
  const s = treeAt(content, i);
  if (s === undefined) return;
  const { width } = layers;
  for (let k = 0; k <= s.over; k++) {
    const j = i - k * width;
    if (j < 0) break;
    layers.cleared[j] = 1;
    layers.blocked[j] = 0;
  }
  // Talado, el tronco ya no choca.
  if (s.trunk) layers.solid[i] = 0;
  const x0 = i % width;
  reshade(layers, content, x0, (i - x0) / width);
}

/**
 * Recalcula la sombra en la caja de radio shadeRadius alrededor de (x0, y0): la mayor de los árboles en pie,
 * igual que scripts/terrain.ts (1 bajo el árbol, lineal hasta 0 a r + 1 tiles de Chebyshev, redondeada a 1/1000).
 */
function reshade(layers: TreeLayers, content: TreeContent, x0: number, y0: number): void {
  const { width, height } = layers;
  const r = content.farm.shadeRadius;
  for (let y = Math.max(0, y0 - r); y <= Math.min(height - 1, y0 + r); y++) {
    for (let x = Math.max(0, x0 - r); x <= Math.min(width - 1, x0 + r); x++) {
      let best = 0;
      for (let ty = Math.max(0, y - r); ty <= Math.min(height - 1, y + r); ty++) {
        for (let tx = Math.max(0, x - r); tx <= Math.min(width - 1, x + r); tx++) {
          const b = ty * width + tx;
          if ((content.terrain.tree[b] ?? 0) === 0 || layers.cleared[b] === 1) continue;
          const d = Math.max(Math.abs(x - tx), Math.abs(y - ty));
          const s = Math.round((1 - d / (r + 1)) * 1000) / 1000;
          if (s > best) best = s;
        }
      }
      layers.shade[y * width + x] = best;
      layers.evapFactor[y * width + x] = 1 - best * content.farm.shadeEvaporation;
    }
  }
}
