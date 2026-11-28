import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { describe, expect, it } from 'vitest';
import { contentWithWalls, stockFor } from '../../tests/builders';
import { createCtx, tick, type TickCtx } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { trapRow, WHO_TEST } from '../world/traps';
import { trapScratch } from '../world/traps-graph';
import { applyCommand, createWorld, type World } from '../world/world';
import { grantCarried } from './storage-ops';
import { TRAP_REJECT } from './trap-commands';
import { TRAP_EVENTS, updateTraps } from './traps';

const C = contentWithWalls(24, 24, [[8, 5]]);

type Rig = { world: World; ctx: TickCtx };

function rig(): Rig {
  const world = createWorld(7, C);
  world.tick = 50;
  return { world, ctx: createCtx(world, C) };
}

/** Aplica el comando con el jugador junto a (x, y) y devuelve los eventos del tick. */
function run(r: Rig, command: Command, x: number, y: number): SimEvent[] {
  r.world.player.x = x + 0.5;
  r.world.player.y = y + 1.5;
  stockFor(r.world, r.ctx, command);
  applyCommand(r.world, command);
  tick(r.world, r.ctx, [updateTraps]);
  return r.ctx.events;
}

function place(r: Rig, component: string, x: number, y: number, x2 = x, y2 = y): number {
  run(r, { type: 'trapPlace', component, x, y, x2, y2 }, x, y);
  return r.world.traps.id[r.world.traps.count - 1] ?? 0;
}

const held = (r: Rig, item: string): number => unitsOf(r.world.storage, item, 'backpack', NO_TILE);

const rejected = (events: readonly SimEvent[]): number | undefined =>
  events.find((e) => e.type === TRAP_EVENTS.rejected)?.actors[0];

describe('trap-commands', () => {
  it('coloca un componente armado con id estable y lo cuenta', () => {
    const r = rig();
    const events = run(r, { type: 'trapPlace', component: 'pit', x: 5, y: 5, x2: -1, y2: -1 }, 5, 5);
    expect(events.map((e) => e.type)).toEqual([TRAP_EVENTS.placed]);
    expect(r.world.traps.count).toBe(1);
    expect(r.world.traps.armed[0]).toBe(1);
    expect(r.world.traps.id[0]).toBe(1);
  });

  it('rechaza colocar cuando el componente no existe, está lejos, fuera del mapa, sobre un muro u ocupado', () => {
    const r = rig();
    place(r, 'pit', 5, 5);
    const at = (component: string, x: number, y: number): Command => ({
      type: 'trapPlace',
      component,
      x,
      y,
      x2: x,
      y2: y,
    });
    expect(rejected(run(r, at('nope', 6, 6), 6, 6))).toBe(TRAP_REJECT.unknown);
    expect(rejected(run(r, at('pit', 12, 12), 2, 2))).toBe(TRAP_REJECT.far);
    expect(rejected(run(r, at('pit', 30, 3), 30, 3))).toBe(TRAP_REJECT.outOfMap);
    expect(rejected(run(r, at('pit', 8, 5), 8, 5))).toBe(TRAP_REJECT.blocked);
    expect(rejected(run(r, at('blade', 5, 5), 5, 5))).toBe(TRAP_REJECT.occupied);
  });

  it('rechaza un cable trampa demasiado largo, que cruza un muro o que pisa otro componente', () => {
    const r = rig();
    place(r, 'pit', 3, 10);
    const tw = (x: number, y: number, x2: number, y2: number): Command => ({
      type: 'trapPlace',
      component: 'tripwire',
      x,
      y,
      x2,
      y2,
    });
    expect(rejected(run(r, tw(1, 12, 20, 12), 1, 12))).toBe(TRAP_REJECT.tripwire);
    expect(rejected(run(r, tw(6, 5, 10, 5), 6, 5))).toBe(TRAP_REJECT.blocked);
    expect(rejected(run(r, tw(1, 10, 5, 10), 1, 10))).toBe(TRAP_REJECT.occupied);
    run(r, tw(1, 14, 5, 14), 1, 14);
    expect(r.world.traps.count).toBe(2);
    expect(trapScratch(r.world.traps, C).tileNode[14 * 24 + 3]).toBe(2);
  });

  it('rechaza cables a un puerto que no existe, de batería a señal o de señal a power', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    const pit = place(r, 'pit', 6, 5);
    const bat = place(r, 'battery', 7, 5);
    const timer = place(r, 'timer', 7, 6);
    const w = (from: number, to: number, port: string): Command => ({ type: 'trapWire', from, to, port });
    expect(rejected(run(r, w(plate, pit, 'b'), 6, 5))).toBe(TRAP_REJECT.port);
    expect(rejected(run(r, w(bat, pit, 'in'), 6, 5))).toBe(TRAP_REJECT.port);
    expect(rejected(run(r, w(plate, timer, 'power'), 7, 6))).toBe(TRAP_REJECT.port);
    expect(rejected(run(r, w(bat, pit, 'power'), 6, 5))).toBe(TRAP_REJECT.port); // el foso es de cuerda
    expect(rejected(run(r, w(plate, 99, 'in'), 6, 5))).toBe(TRAP_REJECT.noNode);
    expect(run(r, w(bat, timer, 'power'), 7, 6).map((e) => e.type)).toEqual([TRAP_EVENTS.wired]);
    expect(rejected(run(r, w(bat, timer, 'power'), 7, 6))).toBe(TRAP_REJECT.duplicate);
  });

  it('rechaza un cable más largo que wireLength', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 1, 1);
    const pit = place(r, 'pit', 20, 20);
    expect(rejected(run(r, { type: 'trapWire', from: plate, to: pit, port: 'in' }, 20, 20))).toBe(TRAP_REJECT.length);
  });

  it('rechaza el cable que cerraría un ciclo', () => {
    const r = rig();
    const a = place(r, 'logic-or', 5, 5);
    const b = place(r, 'logic-not', 6, 5);
    const c = place(r, 'timer', 7, 5);
    run(r, { type: 'trapWire', from: a, to: b, port: 'in' }, 6, 5);
    run(r, { type: 'trapWire', from: b, to: c, port: 'in' }, 7, 5);
    expect(rejected(run(r, { type: 'trapWire', from: c, to: a, port: 'a' }, 5, 5))).toBe(TRAP_REJECT.cycle);
    expect(rejected(run(r, { type: 'trapWire', from: a, to: a, port: 'b' }, 5, 5))).toBe(TRAP_REJECT.cycle);
    expect(r.world.traps.wireCount).toBe(2);
  });

  it('retirar quita sus cables y conserva los de los demás con las filas reasignadas', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    const timer = place(r, 'timer', 6, 5);
    const pit = place(r, 'pit', 7, 5);
    const bat = place(r, 'battery', 7, 6);
    run(r, { type: 'trapWire', from: plate, to: timer, port: 'in' }, 6, 5);
    run(r, { type: 'trapWire', from: timer, to: pit, port: 'in' }, 7, 5);
    run(r, { type: 'trapWire', from: bat, to: timer, port: 'power' }, 6, 5);
    run(r, { type: 'trapRemove', id: plate }, 5, 5);
    const t = r.world.traps;
    expect(t.count).toBe(3);
    expect(t.wireCount).toBe(2);
    const links = Array.from({ length: t.wireCount }, (_, w) => [t.id[t.wireFrom[w] ?? 0], t.id[t.wireTo[w] ?? 0]]);
    expect(links).toEqual(
      expect.arrayContaining([
        [timer, pit],
        [bat, timer],
      ]),
    );
    expect(trapRow(t, plate)).toBe(-1);
  });

  it('rearmar solo vale para lo mecánico y desarmado', () => {
    const r = rig();
    const pit = place(r, 'pit', 5, 5);
    const not = place(r, 'logic-not', 6, 5);
    expect(rejected(run(r, { type: 'trapRearm', id: pit }, 5, 5))).toBe(TRAP_REJECT.armed);
    expect(rejected(run(r, { type: 'trapRearm', id: not }, 6, 5))).toBe(TRAP_REJECT.notRope);
  });

  it('rechaza colocar cuando no caben más componentes', () => {
    const small = contentWithWalls(24, 24, [], { traps: { ...C.traps, capacity: 1 } });
    const world = createWorld(7, small);
    const r = { world, ctx: createCtx(world, small) };
    place(r, 'pit', 5, 5);
    expect(rejected(run(r, { type: 'trapPlace', component: 'pit', x: 6, y: 5, x2: 6, y2: 5 }, 6, 5))).toBe(
      TRAP_REJECT.full,
    );
  });

  it('gasta el coste de la mochila al colocar y lo devuelve al retirar', () => {
    const r = rig();
    const pit = place(r, 'pit', 5, 5);
    expect([held(r, 'stake'), held(r, 'plank')]).toEqual([0, 0]);
    run(r, { type: 'trapRemove', id: pit }, 5, 5);
    expect([held(r, 'stake'), held(r, 'plank')]).toEqual([4, 2]);
  });

  it('el cable trampa cobra su coste por casilla tendida', () => {
    const r = rig();
    grantCarried(r.world, r.ctx, 'scrap', 6);
    applyCommand(r.world, { type: 'trapPlace', component: 'tripwire', x: 5, y: 3, x2: 8, y2: 3 });
    r.world.player.x = 5.5;
    r.world.player.y = 4.5;
    tick(r.world, r.ctx, [updateTraps]);
    expect(r.world.traps.count).toBe(1);
    expect(held(r, 'scrap')).toBe(2); // 4 casillas × 1
  });

  it('rechaza colocar sin material y no gasta lo que sí había', () => {
    const r = rig();
    grantCarried(r.world, r.ctx, 'stake', 4); // faltan las tablas
    r.world.player.x = 5.5;
    r.world.player.y = 6.5;
    applyCommand(r.world, { type: 'trapPlace', component: 'pit', x: 5, y: 5, x2: 5, y2: 5 });
    tick(r.world, r.ctx, [updateTraps]);
    expect(rejected(r.ctx.events)).toBe(TRAP_REJECT.cost);
    expect(r.world.traps.count).toBe(0);
    expect(held(r, 'stake')).toBe(4);
  });

  it('probar de día dispara la placa con la causa de la prueba, la desarma y la cadena actúa', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    const pit = place(r, 'pit', 7, 5);
    run(r, { type: 'trapWire', from: plate, to: pit, port: 'in' }, 7, 5);
    const events = run(r, { type: 'trapTest', id: plate }, 5, 5);
    const tested = events.find((e) => e.type === TRAP_EVENTS.tested);
    const sensed = events.find((e) => e.type === TRAP_EVENTS.sensed);
    const fired = events.find((e) => e.type === TRAP_EVENTS.fired);
    expect(sensed?.actors[2]).toBe(WHO_TEST);
    expect(sensed?.cause).toBe(tested?.id);
    expect(fired?.cause).toBe(sensed?.id);
    expect(r.world.traps.armed[trapRow(r.world.traps, plate)]).toBe(0);
    expect(rejected(run(r, { type: 'trapTest', id: plate }, 5, 5))).toBe(TRAP_REJECT.disarmed);
  });

  it('probar tapa la fotocélula traps.testTicks ticks y luego vuelve a mirar la luz', () => {
    const r = rig();
    const cell = place(r, 'photocell', 5, 5);
    const b = place(r, 'battery', 5, 7);
    run(r, { type: 'trapWire', from: b, to: cell, port: 'power' }, 5, 5);
    r.world.tick = 35; // de día y lejos del anochecer: un día son 100 ticks
    run(r, { type: 'trapTest', id: cell }, 5, 5);
    const row = trapRow(r.world.traps, cell);
    expect(r.world.traps.out[row]).toBe(1);
    for (let k = 1; k < C.traps.testTicks; k++) tick(r.world, r.ctx, [updateTraps]);
    expect(r.world.traps.out[row]).toBe(1);
    tick(r.world, r.ctx, [updateTraps]);
    expect(r.world.traps.out[row]).toBe(0);
  });

  it('rechaza probar de noche, lo que no es sensor y lo que está lejos', () => {
    const r = rig();
    const plate = place(r, 'pressure-plate', 5, 5);
    const pit = place(r, 'pit', 7, 5);
    expect(rejected(run(r, { type: 'trapTest', id: pit }, 7, 5))).toBe(TRAP_REJECT.notSensor);
    expect(rejected(run(r, { type: 'trapTest', id: plate }, 20, 5))).toBe(TRAP_REJECT.far);
    r.world.tick = 95;
    expect(rejected(run(r, { type: 'trapTest', id: plate }, 5, 5))).toBe(TRAP_REJECT.night);
  });
});
