import { describe, expect, it } from 'vitest';
import { worldWith } from '../../tests/builders';
import { deserialize, serialize } from './serialize';
import { COMBAT_BYTES, COMBAT_V14_BYTES } from './serialize-player';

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
    // Tras el bloque combat solo quedan las secuencias de rng (vacías: u16) y los comandos (u32).
    const cut = COMBAT_BYTES - COMBAT_V14_BYTES;
    const end = full.byteLength - 2 - 4; // fin del bloque combat
    const out = new Uint8Array(full.byteLength - cut);
    out.set(full.subarray(0, end - cut));
    out.set(full.subarray(end), end - cut);
    new DataView(out.buffer).setUint16(4, 14, true);
    const result = deserialize(out.buffer);
    if (!result.ok) throw new Error(result.reason);
    expect(result.world.player).toMatchObject({ stamina: 42, readyTick: 9, dodgeX: 0, dodgeUntil: 0, invulnUntil: 0 });
  });
});
