import { describe, expect, it } from 'vitest';
import { projectilesBytes } from './serialize-projectiles';
import { worldWith } from '../../tests/builders';
import { deserialize, serialize } from './serialize';
import { BODY_BYTES, COMBAT_BYTES, COMBAT_V14_BYTES } from './serialize-player';
import { sitesBytes } from './serialize-sites';
import { trapsBytes } from './serialize-traps';
import { corpsesBytes } from './serialize-corpses';
import { treesBytes } from './serialize-trees';

describe('serialize-player', () => {
  it('conserva la posición, el aliento y el esquive cuando se guarda y se carga', () => {
    const world = worldWith({ player: { x: 3.25, y: 7.5 } });
    Object.assign(world.player, {
      stamina: 42,
      readyTick: 9,
      dodgeX: 0.5,
      dodgeY: -0.25,
      dodgeUntil: 12,
      invulnUntil: 14,
    });
    const loaded = deserialize(serialize(world));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.world.player).toEqual(world.player);
  });

  it('migra un guardado v14 sin esquive: aliento y brazo intactos, sin esquive en curso', () => {
    const world = worldWith();
    Object.assign(world.player, { stamina: 42, readyTick: 9, dodgeX: 0.5, dodgeUntil: 12, invulnUntil: 14 });
    const full = new Uint8Array(serialize(world));
    // Tras los bloques combat, body y projectiles solo quedan las secuencias de rng (vacías: u16) y los comandos (u32).
    // Un v14 no tiene el esquive (final del bloque combat) ni los bloques body y projectiles.
    const cut =
      COMBAT_BYTES -
      COMBAT_V14_BYTES +
      BODY_BYTES +
      projectilesBytes(world.projectiles) +
      treesBytes(world.trees) +
      sitesBytes(world.sites) +
      trapsBytes(world.traps) +
      corpsesBytes(world.corpses);
    const end = full.byteLength - 2 - 4; // fin del bloque projectiles
    const out = new Uint8Array(full.byteLength - cut);
    out.set(full.subarray(0, end - cut));
    out.set(full.subarray(end), end - cut);
    new DataView(out.buffer).setUint16(4, 14, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.player).toMatchObject({ stamina: 42, readyTick: 9, dodgeX: 0, dodgeUntil: 0, invulnUntil: 0 });
  });

  it('conserva el agarrón, la exposición y la herida cuando se guarda y se carga', () => {
    const world = worldWith();
    Object.assign(world.player, {
      grabbedBy: 65537,
      grabTaps: 3,
      grabUntil: 40,
      grabEvent: 12,
      exposure: 0.375,
      wound: 1,
      healNights: 1,
    });
    const loaded = deserialize(serialize(world));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.world.player).toEqual(world.player);
  });

  it('migra un guardado v15 sin bloque body: libre, sano y sin exposición', () => {
    const world = worldWith();
    Object.assign(world.player, { stamina: 42, invulnUntil: 14, exposure: 0.5, wound: 1, grabbedBy: 3 });
    const full = new Uint8Array(serialize(world));
    const end = full.byteLength - 2 - 4; // fin del bloque projectiles, que un v15 tampoco tiene
    const cut =
      BODY_BYTES +
      projectilesBytes(world.projectiles) +
      treesBytes(world.trees) +
      sitesBytes(world.sites) +
      trapsBytes(world.traps) +
      corpsesBytes(world.corpses);
    const out = new Uint8Array(full.byteLength - cut);
    out.set(full.subarray(0, end - cut));
    out.set(full.subarray(end), end - cut);
    new DataView(out.buffer).setUint16(4, 15, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.player).toMatchObject({ stamina: 42, invulnUntil: 14, exposure: 0, wound: 0, grabbedBy: -1 });
  });
});
