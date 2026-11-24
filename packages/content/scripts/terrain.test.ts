import { describe, expect, it } from 'vitest';
import type { FarmConfig, Soil, Structure, TiledMap } from '../schemas/index.ts';
import { baseTiles, compileTerrain, treeOrder } from './terrain.ts';

const soil = (id: string, tiles: number[]): Soil => ({
  id,
  nameKey: `soil.${id}.name`,
  tiles,
  baseMoisture: 0.3,
  drainage: 0.1,
  tillable: true,
  flammability: 0,
});
const soils = { gravel: soil('gravel', [1]), loam: soil('loam', []) };
const order = ['gravel', 'loam'];
const farm = { defaultSoil: 'loam', shadeRadius: 1 } as FarmConfig;
/** Árbol alto: copa 48 sobre tronco 49. Muro de una casa: 60 (tejado 70 encima). */
const structures: Record<string, Structure> = {
  tree: {
    id: 'tree',
    kind: 'tree',
    tiles: [[48], [49]],
    over: 1,
    trunk: true,
    fell: { hits: 4, item: 'firewood', qty: 3 },
  },
  bush: { id: 'bush', kind: 'tree', tiles: [[51]], over: 0, trunk: false, fell: { hits: 2, item: 'firewood', qty: 1 } },
  house: { id: 'house', kind: 'building', tiles: [[70], [60]], over: 1, trunk: false },
};

/** Mapa 5×1: gid = índice + 1. */
function map(ground: number[], objects: number[], occlusion?: number[], hollow?: number[]): TiledMap {
  const layer = (name: string, data: number[]) => ({ name, type: 'tilelayer' as const, width: 5, height: 1, data });
  const layers = [layer('ground', ground), layer('objects', objects)];
  if (occlusion !== undefined) layers.push(layer('occlusion', occlusion));
  if (hollow !== undefined) layers.push(layer('hollow', hollow));
  return { width: 5, height: 1, infinite: false, layers, tilesets: [{ firstgid: 1, name: 'tiny-town' }] };
}
const EMPTY = [0, 0, 0, 0, 0];

describe('terrain', () => {
  it('asigna el suelo por tile y el de por defecto a los vacíos', () => {
    const r = compileTerrain(map([2, 0, 0, 0, 0], EMPTY), soils, order, farm, structures);
    expect(r.ok && r.terrain.soil).toEqual([0, 1, 1, 1, 1]);
  });

  it('bloquea la base de un árbol y le da sombra que decrece con la distancia', () => {
    const r = compileTerrain(map(EMPTY, [0, 0, 50, 0, 0]), soils, order, farm, structures);
    expect(r.ok && r.terrain.blocked).toEqual([0, 0, 1, 0, 0]);
    expect(r.ok && r.terrain.shade).toEqual([0, 0.5, 1, 0.5, 0]);
  });

  it('marca la base de cada árbol con su índice + 1 en treeOrder, y nada en las casas', () => {
    const r = compileTerrain(map(EMPTY, [52, 0, 50, 61, 0]), soils, order, farm, structures);
    expect(treeOrder(structures)).toEqual(['bush', 'tree']);
    expect(r.ok && r.terrain.tree).toEqual([1, 0, 2, 0, 0]);
  });

  it('bloquea la base de una casa sin darle sombra', () => {
    const r = compileTerrain(map(EMPTY, [0, 61, 0, 0, 0]), soils, order, farm, structures);
    expect(r.ok && r.terrain.blocked).toEqual([0, 1, 0, 0, 0]);
    expect(r.ok && r.terrain.shade).toEqual(EMPTY);
  });

  it('marca como tapado lo que hay bajo una copa o un tejado, sin bloquearlo', () => {
    const r = compileTerrain(map(EMPTY, EMPTY, [0, 0, 49, 71, 0]), soils, order, farm, structures);
    expect(r.ok && r.terrain.covered).toEqual([0, 0, 1, 1, 0]);
    expect(r.ok && r.terrain.blocked).toEqual(EMPTY);
  });

  it('marca hondonada cualquier tile de la capa hollow, y ninguna si el mapa no la trae', () => {
    const r = compileTerrain(map(EMPTY, EMPTY, undefined, [0, 1, 7, 0, 0]), soils, order, farm, structures);
    expect(r.ok && r.terrain.hollow).toEqual([0, 1, 1, 0, 0]);
    const none = compileTerrain(map(EMPTY, EMPTY), soils, order, farm, structures);
    expect(none.ok && none.terrain.hollow).toEqual(EMPTY);
  });

  it('toma como base solo las filas bajo over', () => {
    expect([...baseTiles(structures, 'tree')]).toEqual([49, 51]);
    expect([...baseTiles(structures, 'building')]).toEqual([60]);
  });

  it('falla cuando falta la capa objects', () => {
    const m = map(EMPTY, EMPTY);
    expect(compileTerrain({ ...m, layers: m.layers.slice(0, 1) }, soils, order, farm, structures).ok).toBe(false);
  });
});
