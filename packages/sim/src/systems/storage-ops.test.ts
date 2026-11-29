import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import { createCtx } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { grantCarried, roomIn } from './storage-ops';
import { storageTables } from './storage-tables';

const CARRIED = storageTables(TEST_CONTENT).carried;
const BACKPACK = TEST_CONTENT.stores[CARRIED];
const SLOTS = BACKPACK?.role === 'carried' ? BACKPACK.slots : 0;
const STACK = BACKPACK?.role === 'carried' ? BACKPACK.stackSize : 0;

describe('storage-ops', () => {
  it('mete en la mochila lo que pide grantCarried cuando cabe', () => {
    const world = worldWith({});
    expect(grantCarried(world, createCtx(world, TEST_CONTENT), 'firewood', 5)).toBe(5);
    expect(unitsOf(world.storage, 'firewood', CARRIED, NO_TILE)).toBe(5);
  });

  it('recorta a todas las ranuras de la mochila cuando se pide de más de un solo objeto', () => {
    const world = worldWith({});
    expect(grantCarried(world, createCtx(world, TEST_CONTENT), 'firewood', SLOTS * STACK + 10)).toBe(SLOTS * STACK);
  });

  it('abre otra ranura con lo que pasa de una pila llena', () => {
    const world = worldWith({});
    const ctx = createCtx(world, TEST_CONTENT);
    grantCarried(world, ctx, 'firewood', STACK + 5);
    // Lo que queda: las ranuras libres menos las dos que ocupa la leña, y el hueco de su segunda ranura.
    const s = world.storage;
    const store = TEST_CONTENT.stores[CARRIED];
    if (store === undefined) throw new Error('sin mochila');
    const slot = s.storeIds.indexOf(CARRIED) + 1;
    expect(roomIn(s, store, slot, NO_TILE, s.itemIds.indexOf('firewood') + 1)).toBe((SLOTS - 1) * STACK - 5);
    expect(roomIn(s, store, slot, NO_TILE, 0)).toBe((SLOTS - 2) * STACK);
  });

  it('no mete un objeto nuevo cuando todas las ranuras están ocupadas por otros', () => {
    const world = worldWith({});
    const ctx = createCtx(world, TEST_CONTENT);
    expect(grantCarried(world, ctx, 'firewood', (SLOTS - 1) * STACK + 1)).toBe((SLOTS - 1) * STACK + 1);
    expect(grantCarried(world, ctx, 'scrap', 3)).toBe(0);
    expect(grantCarried(world, ctx, 'firewood', 100)).toBe(STACK - 1);
  });

  it('no toca el mundo cuando el objeto no existe en content', () => {
    const world = worldWith({});
    const before = hashWorld(world);
    expect(grantCarried(world, createCtx(world, TEST_CONTENT), 'wood', 10)).toBe(0);
    expect(hashWorld(world)).toBe(before);
  });
});
