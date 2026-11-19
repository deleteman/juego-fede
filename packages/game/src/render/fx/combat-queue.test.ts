import { BURN_EVENTS, COMBAT_EVENTS, GRAB_EVENTS, SITE_EVENTS, WHISTLE_EVENTS, type SimEvent } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { AT_PLAYER, CFX, createCombatQueue, decodeCombat, NO_WEAPON, type CombatEntry } from './combat-queue';

const ev = (type: string, actors: number[]): SimEvent => ({ id: 1, tick: 0, type, actors, cause: null });
const out = (): CombatEntry => ({ kind: CFX.stunned, weapon: 0, tile: 0 });

describe('decodeCombat', () => {
  it('un golpe trae arma y tile; esquivar, agarrar y morder solo tile; soltarse va al jugador', () => {
    const o = out();
    expect(decodeCombat(ev(COMBAT_EVENTS.downed, [1, 0, 42]), o)).toBe(true);
    expect(o).toEqual({ kind: CFX.downed, weapon: 1, tile: 42 });
    decodeCombat(ev(COMBAT_EVENTS.killed, [0, 1, 7]), o);
    expect(o).toEqual({ kind: CFX.killed, weapon: 0, tile: 7 });
    decodeCombat(ev(COMBAT_EVENTS.dodged, [9]), o);
    expect(o).toEqual({ kind: CFX.dodged, weapon: NO_WEAPON, tile: 9 });
    decodeCombat(ev(GRAB_EVENTS.bitten, [0, 11]), o);
    expect(o).toEqual({ kind: CFX.bitten, weapon: NO_WEAPON, tile: 11 });
    decodeCombat(ev(GRAB_EVENTS.released, [6]), o);
    expect(o).toEqual({ kind: CFX.released, weapon: NO_WEAPON, tile: AT_PLAYER });
  });

  it('lo que cae trae arma y tile de caída; el lanzamiento no tiene efecto propio', () => {
    const o = out();
    expect(decodeCombat(ev(COMBAT_EVENTS.landed, [3, 250]), o)).toBe(true);
    expect(o).toEqual({ kind: CFX.landed, weapon: 3, tile: 250 });
  });

  it('un golpe en un solar martilla en su tile y terminar una etapa levanta la nube', () => {
    const o = out();
    expect(decodeCombat(ev(SITE_EVENTS.supplied, [0, 0, 1, 81]), o)).toBe(true);
    expect(o).toEqual({ kind: CFX.hammered, weapon: NO_WEAPON, tile: 81 });
    decodeCombat(ev(SITE_EVENTS.hit, [0, 1, 3, 82]), o);
    expect(o).toEqual({ kind: CFX.hammered, weapon: NO_WEAPON, tile: 82 });
    decodeCombat(ev(SITE_EVENTS.stage, [0, 1, 1, 83]), o);
    expect(o).toEqual({ kind: CFX.raised, weapon: NO_WEAPON, tile: 83 });
    decodeCombat(ev(SITE_EVENTS.built, [0, 2, 0, 84]), o);
    expect(o).toEqual({ kind: CFX.raised, weapon: NO_WEAPON, tile: 84 });
  });

  it('el silbido sale del jugador, sin arma', () => {
    const o = out();
    expect(decodeCombat(ev(WHISTLE_EVENTS.whistled, []), o)).toBe(true);
    expect(o).toEqual({ kind: CFX.whistled, weapon: NO_WEAPON, tile: AT_PLAYER });
  });

  it('un zombie que se prende, se consume o se apaga trae su tile, sin arma', () => {
    const o = out();
    expect(decodeCombat(ev(BURN_EVENTS.ignited, [0, 77]), o)).toBe(true);
    expect(o).toEqual({ kind: CFX.ignited, weapon: NO_WEAPON, tile: 77 });
    decodeCombat(ev(BURN_EVENTS.burned, [1, 78]), o);
    expect(o).toEqual({ kind: CFX.burned, weapon: NO_WEAPON, tile: 78 });
    decodeCombat(ev(BURN_EVENTS.doused, [0, 79]), o);
    expect(o).toEqual({ kind: CFX.doused, weapon: NO_WEAPON, tile: 79 });
  });

  it('ignora lo que no tiene efecto de combate', () => {
    expect(decodeCombat(ev(COMBAT_EVENTS.thrown, [3, 250]), out())).toBe(false);
    expect(decodeCombat(ev(COMBAT_EVENTS.rejected, [2]), out())).toBe(false);
    expect(decodeCombat(ev(GRAB_EVENTS.wounded, []), out())).toBe(false);
    expect(decodeCombat(ev('farm.tilled', [3]), out())).toBe(false);
  });
});

describe('createCombatQueue', () => {
  it('saca en orden y, llena, descarta lo más viejo', () => {
    const q = createCombatQueue(2);
    q.push(ev(COMBAT_EVENTS.dodged, [1]));
    q.push(ev(COMBAT_EVENTS.rejected, [0]));
    q.push(ev(COMBAT_EVENTS.dodged, [2]));
    q.push(ev(COMBAT_EVENTS.dodged, [3]));
    const o = out();
    const tiles: number[] = [];
    while (q.pop(o)) tiles.push(o.tile);
    expect(tiles).toEqual([2, 3]);
  });
});
