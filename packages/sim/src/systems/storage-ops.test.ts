import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import { createCtx } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { grantCarried } from './storage-ops';
import { storageTables } from './storage-tables';

const CARRIED = storageTables(TEST_CONTENT).carried;
const BACKPACK = TEST_CONTENT.stores[CARRIED];
const CAPACITY = BACKPACK !== undefined && 'capacity' in BACKPACK ? BACKPACK.capacity : 0;

describe('storage-ops', () => {
  it('mete en la mochila lo que pide grantCarried cuando cabe', () => {
    const world = worldWith({});
    expect(grantCarried(world, createCtx(world, TEST_CONTENT), 'firewood', 5)).toBe(5);
    expect(unitsOf(world.storage, 'firewood', CARRIED, NO_TILE)).toBe(5);
  });

  it('recorta a la capacidad de la mochila cuando se pide de más', () => {
    const world = worldWith({});
    expect(grantCarried(world, createCtx(world, TEST_CONTENT), 'firewood', CAPACITY + 10)).toBe(CAPACITY);
  });

  it('no toca el mundo cuando el objeto no existe en content', () => {
    const world = worldWith({});
    const before = hashWorld(world);
    expect(grantCarried(world, createCtx(world, TEST_CONTENT), 'wood', 10)).toBe(0);
    expect(hashWorld(world)).toBe(before);
  });
});
