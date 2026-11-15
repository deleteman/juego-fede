import { describe, expect, it } from 'vitest';
import type { FarmConfig, Soil, TiledMap } from '../schemas/index.ts';
import { compileTerrain } from './terrain.ts';

const soil = (id: string, tiles: number[]): Soil => ({
  id,
  nameKey: `soil.${id}.name`,
  tiles,
  baseMoisture: 0.3,
  drainage: 0.1,
  tillable: true,
});
const soils = { gravel: soil('gravel', [1]), loam: soil('loam', []) };
const order = ['gravel', 'loam'];
const farm = { defaultSoil: 'loam', treeTiles: [49], shadeRadius: 1 } as FarmConfig;

/** Mapa 5×1: gid = índice + 1. Grava en x=0, árbol en x=2. */
function map(ground: number[], objects: number[]): TiledMap {
  const layer = (name: string, data: number[]) => ({ name, type: 'tilelayer' as const, width: 5, height: 1, data });
  return {
    width: 5,
    height: 1,
    infinite: false,
    layers: [layer('ground', ground), layer('objects', objects)],
    tilesets: [{ firstgid: 1, name: 'kenney-1bit' }],
  };
}

describe('terrain', () => {
  it('asigna el suelo por tile y el de por defecto a los vacíos', () => {
    const r = compileTerrain(map([2, 0, 0, 0, 0], [0, 0, 0, 0, 0]), soils, order, farm);
    expect(r.ok && r.terrain.soil).toEqual([0, 1, 1, 1, 1]);
  });

  it('bloquea el árbol y le da sombra que decrece con la distancia', () => {
    const r = compileTerrain(map([0, 0, 0, 0, 0], [0, 0, 50, 0, 0]), soils, order, farm);
    expect(r.ok && r.terrain.blocked).toEqual([0, 0, 1, 0, 0]);
    expect(r.ok && r.terrain.shade).toEqual([0, 0.5, 1, 0.5, 0]);
  });

  it('falla cuando falta la capa objects', () => {
    const m = map([0, 0, 0, 0, 0], [0, 0, 0, 0, 0]);
    expect(compileTerrain({ ...m, layers: m.layers.slice(0, 1) }, soils, order, farm).ok).toBe(false);
  });
});
