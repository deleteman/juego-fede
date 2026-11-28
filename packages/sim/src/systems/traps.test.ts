import { describe, expect, it } from 'vitest';
import { armed, C, kindOf, of, out, place, power, rig, setLight, step, wire, DAY, NIGHT } from '../../tests/traps-rig';
import { CONTENT, type Component } from '@barbecho/content';
import type { SimContent } from '../tick';
import { hashWorld } from '../core/hash';
import { trapRow, WHO_NONE, WHO_PLAYER } from '../world/traps';
import { applyCommand } from '../world/world';
import { ZKIND } from '../world/zombies';
import { spawnErrante } from './zombies-sense';
import { TRAP_EVENTS } from './traps';

const GOLDEN_TRAPS_1000 = 3132249964;
const comp = (id: string, patch: object): Component => ({ ...(CONTENT.components[id] as Component), ...patch });

describe('traps', () => {
  it('la placa da un pulso de un tick y se desarma cuando la pisa un errante', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r);
    expect(out(r, plate)).toBe(1);
    expect(armed(r, plate)).toBe(0);
    const sensed = of(r, TRAP_EVENTS.sensed);
    expect(sensed.map((e) => e.actors)).toEqual([[kindOf('pressure-plate'), 5 * 24 + 5, 1 + ZKIND.errante]]);
    step(r, 3);
    expect(out(r, plate)).toBe(0);
    expect(of(r, TRAP_EVENTS.sensed)).toHaveLength(1);
  });

  it('la placa vuelve a disparar cuando se rearma', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r, 2);
    r.world.player.x = 5.5;
    r.world.player.y = 6.5;
    applyCommand(r.world, { type: 'trapRearm', id: plate });
    step(r); // se rearma al aplicar el comando y el errante, que sigue encima, la pisa en el mismo tick
    expect(of(r, TRAP_EVENTS.rearmed)).toHaveLength(1);
    expect(of(r, TRAP_EVENTS.sensed)).toHaveLength(2);
  });

  it('la placa sabe que la pisa el jugador', () => {
    const r = rig();
    place(r, 'pressure-plate', 5, 5);
    r.world.player.x = 5.2;
    r.world.player.y = 5.8;
    step(r);
    expect(of(r, TRAP_EVENTS.sensed)[0]?.actors[2]).toBe(WHO_PLAYER);
  });

  it('el cable trampa salta cuando lo cruza un errante por mitad del tramo', () => {
    const r = rig();
    const wireTrap = place(r, 'tripwire', 4, 8, 8, 8);
    spawnErrante(r.world.zombies, 6.5, 8.5);
    step(r);
    expect(out(r, wireTrap)).toBe(1);
    expect(of(r, TRAP_EVENTS.sensed)[0]?.actors[1]).toBe(8 * 24 + 4);
    spawnErrante(r.world.zombies, 9.5, 8.5);
    expect(of(r, TRAP_EVENTS.sensed)).toHaveLength(1);
  });

  it('la fotocélula vale 1 de noche y a oscuras, gastando batería', () => {
    const r = rig(NIGHT);
    const cell = place(r, 'photocell', 5, 5);
    const b = power(r, cell, 6, 5);
    step(r);
    expect(out(r, cell)).toBe(1);
    expect(r.world.traps.charge[trapRow(r.world.traps, b)]).toBeLessThan(1000);
    expect(of(r, TRAP_EVENTS.sensed).map((e) => e.actors[2])).toEqual([WHO_NONE]);
  });

  it('la fotocélula vale 0 de día, con luz encima o sin batería', () => {
    const day = rig(DAY);
    const a = place(day, 'photocell', 5, 5);
    power(day, a, 6, 5);
    step(day);
    expect(out(day, a)).toBe(0);

    const lit = rig(NIGHT);
    const l = place(lit, 'photocell', 5, 5);
    power(lit, l, 6, 5);
    setLight(lit, 5, 5, 1);
    step(lit);
    expect(out(lit, l)).toBe(0);

    const dry = rig(NIGHT);
    const d = place(dry, 'photocell', 5, 5);
    step(dry);
    expect(out(dry, d)).toBe(0);
  });

  it('el temporizador sin entrada late cada periodo', () => {
    const r = rig();
    const timer = place(r, 'timer', 5, 5);
    power(r, timer, 6, 5);
    const beats: number[] = [];
    for (let i = 0; i < 20; i++) {
      step(r);
      beats.push(out(r, timer));
    }
    expect(beats.filter((v) => v === 1).length).toBe(4);
    const first = beats.indexOf(1);
    expect(beats[first + 5]).toBe(1);
  });

  it('el temporizador no late sin batería', () => {
    const r = rig();
    const timer = place(r, 'timer', 5, 5);
    let beats = 0;
    for (let i = 0; i < 20; i++) {
      step(r);
      beats += out(r, timer);
    }
    expect(beats).toBe(0);
  });

  it('las placas Y, O y NO siguen su tabla de verdad', () => {
    // Dos fotocélulas de noche en celdas distintas como entradas de nivel; la luz decide cada una.
    const r = rig(NIGHT);
    const a = place(r, 'photocell', 1, 1);
    const b = place(r, 'photocell', 9, 1);
    const and = place(r, 'logic-and', 5, 9);
    const or = place(r, 'logic-or', 6, 9);
    const not = place(r, 'logic-not', 7, 9);
    const bat = place(r, 'battery', 5, 10);
    for (const n of [a, b, and, or, not]) wire(r, bat, n, 'power');
    wire(r, a, and, 'a');
    wire(r, b, and, 'b');
    wire(r, a, or, 'a');
    wire(r, b, or, 'b');
    wire(r, a, not, 'in');
    const table: number[][] = [];
    for (const [la, lb] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]) {
      setLight(r, 1, 1, la === 1 ? 0 : 1);
      setLight(r, 9, 1, lb === 1 ? 0 : 1);
      step(r);
      table.push([out(r, and), out(r, or), out(r, not)]);
    }
    expect(table).toEqual([
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
      [1, 1, 0],
    ]);
  });

  it('la placa NO sin nada conectado vale 1 mientras tenga batería', () => {
    const r = rig();
    const not = place(r, 'logic-not', 5, 5);
    power(r, not, 6, 5);
    step(r);
    expect(out(r, not)).toBe(1);
  });

  it('el foso se abre en el flanco y queda abierto hasta rearmarlo; la cuchilla da un golpe', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    const pit = place(r, 'pit', 6, 5);
    const blade = place(r, 'blade', 7, 5);
    wire(r, plate, pit);
    wire(r, plate, blade);
    spawnErrante(r.world.zombies, 5.5, 5.5);
    step(r);
    expect([out(r, pit), out(r, blade)]).toEqual([1, 1]);
    step(r, 5);
    expect([out(r, pit), out(r, blade)]).toEqual([1, 0]);
    expect(of(r, TRAP_EVENTS.fired)).toHaveLength(2);
    r.world.player.x = 6.5;
    r.world.player.y = 6.5;
    applyCommand(r.world, { type: 'trapRearm', id: pit });
    step(r);
    expect(out(r, pit)).toBe(0);
  });

  it('altavoz y aspersor actúan mientras su entrada vale 1 y avisan una vez', () => {
    const r = rig(NIGHT);
    const cell = place(r, 'photocell', 5, 5);
    const speaker = place(r, 'speaker', 6, 5);
    const sprayer = place(r, 'lime-sprayer', 7, 5);
    const bat = place(r, 'battery', 6, 6);
    for (const n of [cell, speaker, sprayer]) wire(r, bat, n, 'power');
    wire(r, cell, speaker);
    wire(r, cell, sprayer);
    step(r, 4);
    expect([out(r, speaker), out(r, sprayer)]).toEqual([1, 1]);
    expect(of(r, TRAP_EVENTS.fired).map((e) => e.actors[0])).toEqual([kindOf('speaker'), kindOf('lime-sprayer')]);
    setLight(r, 5, 5, 1);
    step(r);
    expect([out(r, speaker), out(r, sprayer)]).toEqual([0, 0]);
  });

  it('el altavoz no suena sin batería aunque le llegue la señal', () => {
    const r = rig(NIGHT);
    const cell = place(r, 'photocell', 5, 5);
    const speaker = place(r, 'speaker', 6, 5);
    power(r, cell, 5, 6);
    wire(r, cell, speaker);
    step(r, 3);
    expect(out(r, cell)).toBe(1);
    expect(out(r, speaker)).toBe(0);
    expect(of(r, TRAP_EVENTS.fired)).toHaveLength(0);
  });

  it('la batería se agota, lo cuenta y deja de alimentar', () => {
    const small: SimContent = { ...C, components: { ...C.components, battery: comp('battery', { charge: 9 }) } };
    const r = rig(DAY, small);
    const not = place(r, 'logic-not', 5, 5);
    power(r, not, 6, 5);
    step(r, 12);
    expect(of(r, TRAP_EVENTS.drained)).toHaveLength(1);
    expect(out(r, not)).toBe(0);
  });

  it('una cadena placa → temporizador → foso abre el foso con el retardo y la causa del sensor', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    const timer = place(r, 'timer', 6, 5);
    const pit = place(r, 'pit', 7, 5);
    power(r, timer, 6, 6);
    wire(r, plate, timer);
    wire(r, timer, pit);
    spawnErrante(r.world.zombies, 5.5, 5.5);
    const start = r.world.tick;
    for (let i = 0; i < 10 && out(r, pit) === 0; i++) step(r);
    const sensed = of(r, TRAP_EVENTS.sensed)[0];
    const fired = of(r, TRAP_EVENTS.fired)[0];
    expect(sensed?.tick).toBe(start);
    expect(fired?.tick).toBe(start + 3); // delay del temporizador del test
    expect(fired?.cause).toBe(sensed?.id);
  });

  it('placa Y fotocélula → foso solo dispara de noche', () => {
    const run = (at: number): number => {
      const r = rig(at);
      const plate = place(r, 'pressure-plate', 5, 5);
      const cell = place(r, 'photocell', 9, 9);
      const and = place(r, 'logic-and', 6, 5);
      const pit = place(r, 'pit', 7, 5);
      const bat = place(r, 'battery', 6, 6);
      wire(r, bat, cell, 'power');
      wire(r, bat, and, 'power');
      wire(r, cell, and, 'a'); // la fotocélula primero: la causa no depende del orden de los cables
      wire(r, plate, and, 'b');
      wire(r, and, pit);
      spawnErrante(r.world.zombies, 5.5, 5.5);
      step(r, 2);
      const fired = of(r, TRAP_EVENTS.fired)[0];
      // La causa es quien pisó la placa: la fotocélula ya estaba a 1, así que no es lo último que pasó.
      const stepped = of(r, TRAP_EVENTS.sensed).find((e) => e.actors[0] === kindOf('pressure-plate'));
      if (fired !== undefined) expect(fired.cause).toBe(stepped?.id);
      return out(r, pit);
    };
    expect(run(DAY)).toBe(0);
    expect(run(NIGHT - 10)).toBe(1);
  });

  it('es determinista: mismo grafo y mismos comandos dan el mismo hash a 1.000 ticks', () => {
    const build = (): number => {
      const r = rig(0);
      const timer = place(r, 'timer', 5, 5);
      const pit = place(r, 'pit', 6, 5);
      power(r, timer, 6, 6);
      wire(r, timer, pit);
      spawnErrante(r.world.zombies, 9.5, 9.5);
      step(r, 1000);
      return hashWorld(r.world);
    };
    const a = build();
    expect(build()).toBe(a);
    expect(a).toBe(GOLDEN_TRAPS_1000);
  });
});
