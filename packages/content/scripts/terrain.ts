// Compila la rejilla de terreno de un mapa de Tiled: suelo por tile, sombra de árboles y tiles bloqueados.
// Las reglas (qué tile es qué suelo, cuánta sombra da un árbol) viven en data/soil y data/config/farm.json.
import type { FarmConfig, Soil, Terrain, TiledMap } from '../schemas/index.ts';
import { isTileLayer } from '../schemas/index.ts';

export type TerrainResult = { ok: true; terrain: Terrain } | { ok: false; message: string };

/** `soilOrder` fija el índice de cada suelo en la rejilla (ids ordenados). */
export function compileTerrain(
  map: TiledMap,
  soils: Readonly<Record<string, Soil>>,
  soilOrder: readonly string[],
  farm: FarmConfig,
): TerrainResult {
  const { width, height } = map;
  const firstgid = map.tilesets[0]?.firstgid ?? 1;
  const layer = (name: string) => map.layers.filter(isTileLayer).find((l) => l.name === name);
  const ground = layer('ground');
  const objects = layer('objects');
  if (ground === undefined || objects === undefined) return { ok: false, message: 'faltan las capas ground u objects' };
  if (ground.data.length !== width * height || objects.data.length !== width * height) {
    return { ok: false, message: 'las capas no miden width × height' };
  }
  const defaultIndex = soilOrder.indexOf(farm.defaultSoil);
  if (defaultIndex < 0) return { ok: false, message: `defaultSoil "${farm.defaultSoil}" no existe en data/soil` };

  const soilOfTile = new Map<number, number>();
  for (const [i, id] of soilOrder.entries()) for (const t of soils[id]?.tiles ?? []) soilOfTile.set(t, i);
  const trees = new Set(farm.treeTiles);

  const n = width * height;
  const soil = new Array<number>(n).fill(defaultIndex);
  const shade = new Array<number>(n).fill(0);
  const blocked = new Array<number>(n).fill(0);
  const r = farm.shadeRadius;
  for (let i = 0; i < n; i++) {
    const g = ground.data[i] ?? 0;
    if (g !== 0) soil[i] = soilOfTile.get(g - firstgid) ?? defaultIndex;
    const o = objects.data[i] ?? 0;
    if (o === 0 || !trees.has(o - firstgid)) continue;
    blocked[i] = 1;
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
  return { ok: true, terrain: { width, height, soil, shade, blocked } };
}
