import { describe, expect, it } from 'vitest';
import { C, kindOf, of, out, place, power, rig, step, wire, NIGHT, type Rig } from '../../tests/traps-rig';
import { hashWorld } from '../core/hash';
import { applyCommand } from '../world/world';
import { ZKIND, ZSTATE } from '../world/zombies';
import { HIT } from './damage';
import { MYCELIUM_EVENTS } from './mycelium';
import { TRAP_EVENTS } from './traps';
import { spawnErrante } from './zombies-sense';

const GOLDEN_ACTUATORS_1000 = 3822358097;
const W = C.terrain.width;
const blade = C.components['blade'];
const pit = C.components['pit'];
const speaker = C.components['speaker'];
if (blade?.behavior !== 'blade' || pit?.behavior !== 'pit' || speaker?.behavior !== 'speaker')
  throw new Error('content');

/** Placa en (5, 5) cableada a un actuador en (ax, ay). */
function plateTo(r: Rig, actuator: string, ax: number, ay: number): { plate: number; act: number } {
  const plate = place(r, 'pressure-plate', 5, 5);
  const act = place(r, actuator, ax, ay);
  wire(r, plate, act);
  return { plate, act };
}

describe('trap-actuators', () => {
  it('la cuchilla derriba al errante a su alcance, lo aparta y suena; al que está lejos no lo toca', () => {
    const r = rig();
    plateTo(r, 'blade', 8, 5);
    spawnErrante(r.world.zombies, 9.2, 5.5); // a 0,7 del centro de la cuchilla
    spawnErrante(r.world.zombies, 12.5, 5.5); // fuera de alcance
    spawnErrante(r.world.zombies, 5.5, 5.5); // pisa la placa
    step(r);
    const z = r.world.zombies.agents;
    expect(Array.from(z.state.subarray(0, 3))).toEqual([ZSTATE.down, ZSTATE.drift, ZSTATE.drift]);
    expect(z.x[0]).toBeCloseTo(9.2 + blade.pushTiles);
    const hit = of(r, TRAP_EVENTS.hit);
    const fired = of(r, TRAP_EVENTS.fired)[0];
    expect(hit.map((e) => e.actors)).toEqual([[kindOf('blade'), ZKIND.errante, 5 * W + 9, HIT.downed]]);
    expect(hit[0]?.cause).toBe(fired?.id);
    const f = r.world.fields;
    expect(Array.from(f.soundCause.subarray(0, f.soundCount))).toEqual([hit[0]?.id]);
  });

  it('la cuchilla remata al que ya estaba derribado', () => {
    const r = rig();
    plateTo(r, 'blade', 8, 5);
    spawnErrante(r.world.zombies, 8.5, 5.5);
    r.world.zombies.agents.state[0] = ZSTATE.down;
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r);
    expect(r.world.zombies.agents.count).toBe(1);
    expect(of(r, TRAP_EVENTS.hit)[0]?.actors[3]).toBe(HIT.killed);
  });

  it('el errante que pisa el foso abierto cae y muere, con la causa encadenada hasta la placa', () => {
    const r = rig();
    plateTo(r, 'pit', 8, 5);
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r);
    expect(r.world.zombies.agents.count).toBe(1); // la placa no está sobre el foso
    spawnErrante(r.world.zombies, 8.4, 5.6);
    step(r);
    expect(r.world.zombies.agents.count).toBe(1);
    const sensed = of(r, TRAP_EVENTS.sensed)[0];
    const fired = of(r, TRAP_EVENTS.fired)[0];
    const hit = of(r, TRAP_EVENTS.hit);
    expect(fired?.cause).toBe(sensed?.id);
    expect(hit.map((e) => [e.actors, e.cause])).toEqual([
      [[kindOf('pit'), ZKIND.errante, 5 * W + 8, HIT.killed], fired?.id],
    ]);
  });

  it('cae en el mismo tick quien está encima al abrirse; rearmado ya no tumba', () => {
    const r = rig();
    const { act } = plateTo(r, 'pit', 8, 5);
    spawnErrante(r.world.zombies, 8.5, 5.5);
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r);
    expect(of(r, TRAP_EVENTS.hit)).toHaveLength(1);
    r.world.player.x = 8.5;
    r.world.player.y = 6.5;
    applyCommand(r.world, { type: 'trapRearm', id: act });
    step(r);
    expect(out(r, act)).toBe(0);
    spawnErrante(r.world.zombies, 8.5, 5.5);
    r.world.player.x = 1.5;
    r.world.player.y = 22.5;
    step(r, 3);
    expect(of(r, TRAP_EVENTS.hit)).toHaveLength(1);
  });

  it('el jugador no cae al foso abierto', () => {
    const r = rig();
    plateTo(r, 'pit', 8, 5);
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r);
    r.world.player.x = 8.5;
    r.world.player.y = 5.5;
    step(r, 2);
    expect(of(r, TRAP_EVENTS.hit)).toHaveLength(0);
  });

  it('el altavoz suena al encenderse y cada everyTicks mientras le llega señal, con la causa del disparo', () => {
    const r = rig(NIGHT);
    const cell = place(r, 'photocell', 5, 5);
    const spk = place(r, 'speaker', 6, 5);
    const bat = place(r, 'battery', 6, 6);
    wire(r, bat, cell, 'power');
    wire(r, bat, spk, 'power');
    wire(r, cell, spk);
    const f = r.world.fields;
    // Ya sonó una vez: la fotocélula está a 1 y el altavoz se enciende en el tick en que recibe el cable.
    step(r, 2 * speaker.everyTicks);
    const fired = of(r, TRAP_EVENTS.fired)[0];
    expect(f.soundCount).toBe(3);
    expect(Array.from(f.soundCause.subarray(0, 3))).toEqual([fired?.id, fired?.id, fired?.id]);
    expect(f.soundLevel[0]).toBeCloseTo(speaker.loudness);
    expect([f.soundX[0], f.soundY[0]]).toEqual([6.5, 5.5]);
  });

  it('el aspersor encala su radio y mata el nodo que hay dentro, con la causa del disparo', () => {
    const r = rig(NIGHT);
    const m = r.world.mycelium;
    const node = 5 * W + 9; // a dos casillas del aspersor
    m.nodeTile[0] = node;
    m.nodeCount = 1;
    m.spore[node] = 100;
    const cell = place(r, 'photocell', 5, 5);
    const spr = place(r, 'lime-sprayer', 7, 5);
    power(r, cell, 5, 6);
    const bat = place(r, 'battery', 7, 6);
    wire(r, bat, spr, 'power');
    wire(r, cell, spr);
    step(r, 2);
    const fired = of(r, TRAP_EVENTS.fired).find((e) => e.actors[0] === kindOf('lime-sprayer'));
    expect(m.nodeCount).toBe(0);
    expect(of(r, MYCELIUM_EVENTS.cleared)[0]?.cause).toBe(fired?.id);
    expect(m.lime[node]).toBe(C.mycelium.lime.hours);
    expect(m.lime[5 * W + 10]).toBe(0); // fuera del radio
  });

  it('el foco alumbra con la causa de su disparo mientras su entrada vale 1 y se apaga al caer', () => {
    const r = rig();
    const not = place(r, 'logic-not', 5, 5); // NO sin entrada: 1 mientras tenga batería
    const spot = place(r, 'spotlight', 7, 5);
    power(r, spot, 7, 7);
    wire(r, not, spot);
    expect(r.world.fields.lightCount).toBe(0); // el NO aún no tiene batería
    const b = power(r, not, 5, 7);
    step(r);
    const fired = of(r, TRAP_EVENTS.fired).find((e) => e.actors[0] === kindOf('spotlight'));
    expect(out(r, spot)).toBe(1);
    expect(r.world.fields.lightCount).toBe(1);
    expect(r.world.fields.lightCause[0]).toBe(fired?.id);
    expect(r.world.fields.lightX[0]).toBeCloseTo(7.5);
    applyCommand(r.world, { type: 'trapRemove', id: b }); // sin batería el NO cae a 0
    r.world.player.x = 5.5;
    r.world.player.y = 8.5;
    step(r, 2);
    expect(out(r, spot)).toBe(0);
    expect(r.world.fields.lightCount).toBe(0);
  });

  it('retirar un foco encendido quita su luz', () => {
    const r = rig();
    const not = place(r, 'logic-not', 5, 5);
    const spot = place(r, 'spotlight', 7, 5);
    power(r, spot, 7, 7);
    power(r, not, 5, 7);
    wire(r, not, spot);
    step(r);
    expect(r.world.fields.lightCount).toBe(1);
    r.world.player.x = 7.5;
    r.world.player.y = 6.5;
    applyCommand(r.world, { type: 'trapRemove', id: spot });
    step(r);
    expect(r.world.fields.lightCount).toBe(0);
  });

  it('es determinista: placa → cuchilla y foso con errantes dan el mismo hash a 1.000 ticks', () => {
    const build = (): number => {
      const r = rig(0);
      const plate = place(r, 'pressure-plate', 5, 5);
      const b = place(r, 'blade', 6, 5);
      const p = place(r, 'pit', 4, 5);
      wire(r, plate, b);
      wire(r, plate, p);
      spawnErrante(r.world.zombies, 6.5, 5.5);
      spawnErrante(r.world.zombies, 4.5, 5.5);
      spawnErrante(r.world.zombies, 5.5, 5.5);
      step(r, 1000);
      return hashWorld(r.world);
    };
    const a = build();
    expect(build()).toBe(a);
    expect(a).toBe(GOLDEN_ACTUATORS_1000);
  });
});
