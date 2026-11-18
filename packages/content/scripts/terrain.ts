// Compila la rejilla de terreno de un mapa de Tiled: suelo por tile, sombra, base y parte alta de las estructuras.
// Capas: ground (suelo), objects (base de estructuras, bajo el jugador), occlusion (parte alta, sobre el jugador)
// y hollow (opcional, oculta: cualquier tile marca una hondonada).
// Las reglas (qué tile es qué suelo, qué tiles son árboles) viven en data/soil, data/structures y data/config/farm.json.
import type { FarmConfig, Soil, Structure, Terrain, TiledMap } from '../schemas/index.ts';
import { isTileLayer } from '../schemas/index.ts';

export type TerrainResult = { ok: true; terrain: Terrain } | { ok: false; message: string };

/** Índices de tile de la base (filas bajo `over`) de las estructuras de un tipo. */
export function baseTiles(structures: Readonly<Record<string, Structure>>, kind: Structure['kind']): Set<number> {
  const out = new Set<number>();
  for (const s of Object.values(structures)) {
    if (s.kind !== kind) continue;
    for (const row of s.tiles.slice(s.over)) for (const t of row) if (t >= 0) out.add(t);
  }
  return out;
}

/** Ids de las estructuras kind tree, ordenados: el índice + 1 es lo que guarda `terrain.tree`. */
export function treeOrder(structures: Readonly<Record<string, Structure>>): string[] {
  return Object.values(structures)
    .filter((s) => s.kind === 'tree')
    .map((s) => s.id)
    .sort();
}

/** `soilOrder` fija el índice de cada suelo en la rejilla (ids ordenados). */
export function compileTerrain(
  map: TiledMap,
  soils: Readonly<Record<string, Soil>>,
  soilOrder: readonly string[],
  farm: FarmConfig,
  structures: Readonly<Record<string, Structure>>,
): TerrainResult {
  const { width, height } = map;
  const n = width * height;
  const firstgid = map.tilesets[0]?.firstgid ?? 1;
  const layer = (name: string) => map.layers.filter(isTileLayer).find((l) => l.name === name);
  const ground = layer('ground');
  const objects = layer('objects');
  const occlusion = layer('occlusion'); // opcional: un mapa sin estructuras altas no la necesita
  const hollowLayer = layer('hollow'); // opcional: un mapa sin hondonadas no la necesita
  if (ground === undefined || objects === undefined) return { ok: false, message: 'faltan las capas ground u objects' };
  if ([ground, objects, occlusion, hollowLayer].some((l) => l !== undefined && l.data.length !== n)) {
    return { ok: false, message: 'las capas no miden width × height' };
  }
  const defaultIndex = soilOrder.indexOf(farm.defaultSoil);
  if (defaultIndex < 0) return { ok: false, message: `defaultSoil "${farm.defaultSoil}" no existe en data/soil` };

  const soilOfTile = new Map<number, number>();
  for (const [i, id] of soilOrder.entries()) for (const t of soils[id]?.tiles ?? []) soilOfTile.set(t, i);
  // Tile de la base → índice + 1 en treeOrder.
  const treeOfTile = new Map<number, number>();
  for (const [k, id] of treeOrder(structures).entries()) {
    for (const t of baseTiles({ [id]: structures[id] as Structure }, 'tree')) treeOfTile.set(t, k + 1);
  }

  const soil = new Array<number>(n).fill(defaultIndex);
  const shade = new Array<number>(n).fill(0);
  const blocked = new Array<number>(n).fill(0);
  const covered = new Array<number>(n).fill(0);
  const hollow = new Array<number>(n).fill(0);
  const tree = new Array<number>(n).fill(0);
  const r = farm.shadeRadius;
  for (let i = 0; i < n; i++) {
    const g = ground.data[i] ?? 0;
    if (g !== 0) soil[i] = soilOfTile.get(g - firstgid) ?? defaultIndex;
    if ((occlusion?.data[i] ?? 0) !== 0) covered[i] = 1;
    if ((hollowLayer?.data[i] ?? 0) !== 0) hollow[i] = 1;
    const o = objects.data[i] ?? 0;
    if (o === 0) continue;
    blocked[i] = 1;
    const k = treeOfTile.get(o - firstgid);
    if (k === undefined) continue;
    tree[i] = k;
    // Sombra 1 bajo el árbol y lineal hasta 0 a r + 1 tiles (distancia de Chebyshev); se queda la mayor.
    const x0 = i % width;
    const y0 = (i - x0) / width;
    for (let y = Math.max(0, y0 - r); y <= Math.min(height - 1, y0 + r); y++) {
      for (let x = Math.max(0, x0 - r); x <= Math.min(width - 1, x0 + r); x++) {
        const d = Math.max(Math.abs(x - x0), Math.abs(y - y0));
        const s = 1 - d / (r + 1);
        const j = y * width + x;
        if (s > (shade[j] ?? 0)) shade[j] = Math.round(s * 1000) / 1000;
      }
    }
  }
  return { ok: true, terrain: { width, height, soil, shade, blocked, covered, hollow, tree } };
}
