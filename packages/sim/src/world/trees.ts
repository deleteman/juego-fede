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
  /** Caja de choque de cada casilla de `built` [x0, y0, x1, y1] en 1/16 de tile (4 por casilla); derivada. */
  builtBox: Uint8Array;
  /** 1 = pila de cadáveres que choca (corpses.blockAt o más, fuera de un foso). Derivado de world.corpses, no se guarda. */
  heaped: Uint8Array;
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
  /** Huella de lo que choca en cada casilla [x0, y0, x1, y1] en 1/16 de tile (4 por casilla): solo dentro choca. */
  readonly box: Uint8Array;
  /** Sombra de los árboles en pie, en [0, 1]. */
  readonly shade: Float32Array;
  /** 1 − sombra · farm.shadeEvaporation: cuánto evapora cada tile respecto a pleno sol. */
  readonly evapFactor: Float32Array;
  readonly content: TreeContent;
};

/** Valores de `TreeLayers.solid`: choca con el jugador y los zombies, o solo con los zombies (la puerta cerrada). */
export const SOLID_ALL = 1;
export const SOLID_ZOMBIES = 2;

/** 1/16 de tile: unidad de las cajas de choque. */
export const SUB = 16;

export function emptyTrees(width: number, height: number): Trees {
  const n = width * height;
  return {
    width,
    height,
    chopped: new Uint8Array(n),
    built: new Uint8Array(n),
    builtBox: new Uint8Array(n * 4),
    heaped: new Uint8Array(n),
  };
}

/**
 * Lo que choca en el punto (sx, sy), en 1/16 de tile y enteros (sin doubles sueltos en bucles por agente): el valor
 * de `solid` si el punto cae dentro de la huella de su casilla, o 0. Fuera del mapa no hay nada sólido.
 */
export function solidAtSub(l: TreeLayers, sx: number, sy: number): number {
  if (sx < 0 || sy < 0) return 0;
  const tx = (sx / SUB) | 0;
  const ty = (sy / SUB) | 0;
  if (tx >= l.width || ty >= l.height) return 0;
  const i = ty * l.width + tx;
  const v = l.solid[i] ?? 0;
  if (v === 0) return 0;
  const lx = sx - tx * SUB;
  const ly = sy - ty * SUB;
  const b = i * 4;
  return lx >= (l.box[b] ?? 0) && ly >= (l.box[b + 1] ?? 0) && lx < (l.box[b + 2] ?? 0) && ly < (l.box[b + 3] ?? 0)
    ? v
    : 0;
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
    box: new Uint8Array(n * 4),
    shade: new Float32Array(n),
    evapFactor: new Float32Array(n),
    content,
  };
  const { blocked, shade } = content.terrain;
  const k = content.farm.shadeEvaporation;
  for (let i = 0; i < n; i++) {
    const b = trees.built[i] ?? 0;
    layers.blocked[i] = (blocked[i] ?? 0) === 1 || b === 1 || b === 2 ? 1 : 0;
    const trunk = treeAt(content, i)?.trunkBox;
    layers.solid[i] = b === 2 ? SOLID_ZOMBIES : b !== 0 || trunk !== undefined ? SOLID_ALL : 0;
    // La huella: la del solar si hay algo alzado; si no, la del tronco.
    for (let k = 0; k < 4; k++) layers.box[i * 4 + k] = b !== 0 ? (trees.builtBox[i * 4 + k] ?? 0) : (trunk?.[k] ?? 0);
    layers.shade[i] = shade[i] ?? 0;
    layers.evapFactor[i] = 1 - (shade[i] ?? 0) * k;
  }
  for (let i = 0; i < n; i++) {
    const s = treeAt(content, i);
    if (s?.fell !== undefined && (trees.chopped[i] ?? 0) >= s.fell.hits) clearTree(layers, content, i);
  }
  for (let i = 0; i < n; i++) if (trees.heaped[i] === 1) restoreSolid(layers, trees, i);
  cache.set(trees, layers);
  return layers;
}

/** Tira las capas vivas de `trees`: la próxima `treeLayers` las rehace (p. ej. al alzar o tirar muros). */
export function invalidateTreeLayers(trees: Trees): void {
  cache.delete(trees);
}

/**
 * Rehace lo que choca en la casilla `i` sin tirar la caché (la pila de cadáveres cambia dentro del tick): lo alzado
 * del solar manda; si no, la pila choca en toda la casilla; si no, el tronco en pie; si no, nada.
 */
export function restoreSolid(layers: TreeLayers, trees: Trees, i: number): void {
  const b = trees.built[i] ?? 0;
  if (b !== 0) return; // muro, puerta o sólido de la etapa: no lo toca la pila
  const o = i * 4;
  if (trees.heaped[i] === 1) {
    layers.solid[i] = SOLID_ALL;
    layers.box[o] = 0;
    layers.box[o + 1] = 0;
    layers.box[o + 2] = SUB;
    layers.box[o + 3] = SUB;
    return;
  }
  const trunk = layers.cleared[i] === 1 ? undefined : treeAt(layers.content, i)?.trunkBox;
  layers.solid[i] = trunk === undefined ? 0 : SOLID_ALL;
  for (let k = 0; k < 4; k++) layers.box[o + k] = trunk?.[k] ?? 0;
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
