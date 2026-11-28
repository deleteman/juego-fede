import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, worldWith } from '../../tests/builders';
import { createCtx } from '../tick';
import { deserialize, serialize } from './serialize';
import { projectilesBytes } from './serialize-projectiles';
import { sitesBytes } from './serialize-sites';
import { trapsBytes } from './serialize-traps';
import { corpsesBytes } from './serialize-corpses';
import { treesBytes } from './serialize-trees';

describe('serialize-projectiles', () => {
  it('conserva lo que está en vuelo cuando se guarda y se carga', () => {
    const world = worldWith();
    const air = world.projectiles;
    air.count = 2;
    air.weapon.set([2, 3]);
    air.fromX.set([1.25, 4]);
    air.fromY.set([2.5, 6]);
    air.toX.set([9.125, 12]);
    air.toY.set([2.5, 3.75]);
    air.launch.set([40, 41]);
    air.land.set([42, 47]);
    air.cause.set([7, 8]);
    const loaded = deserialize(serialize(world));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.world.projectiles).toEqual(air);
  });

  it('migra un guardado v16 sin proyectiles: carga sin nada en vuelo y con la tabla del contenido', () => {
    const world = worldWith();
    const full = new Uint8Array(serialize(world));
    // Tras el bloque projectiles solo quedan las secuencias de rng (vacías: u16) y los comandos (u32).
    const cut =
      projectilesBytes(world.projectiles) +
      treesBytes(world.trees) +
      sitesBytes(world.sites) +
      trapsBytes(world.traps) +
      corpsesBytes(world.corpses);
    const end = full.byteLength - 2 - 4;
    const out = new Uint8Array(full.byteLength - cut);
    out.set(full.subarray(0, end - cut));
    out.set(full.subarray(end), end - cut);
    new DataView(out.buffer).setUint16(4, 16, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.projectiles.count).toBe(0);
    createCtx(result.world, TEST_CONTENT);
    expect(result.world.projectiles.weapon.length).toBe(TEST_CONTENT.combat.maxProjectiles);
  });
});
