// Banco de pruebas del grafo de componentes: un llano pequeño, colocar y cablear acercando al jugador, avanzar
// solo `updateTraps` y recoger los eventos.
import { CONTENT, type Component } from '@barbecho/content';
import type { SimEvent } from '../src/core/events';
import { updateTraps } from '../src/systems/traps';
import { createCtx, tick, type SimContent, type TickCtx } from '../src/tick';
import { cellOf, fieldScratch } from '../src/world/fields';
import { trapRow } from '../src/world/traps';
import { applyCommand, createWorld, type World } from '../src/world/world';
import { contentWithWalls, stockFor } from './builders';

const comp = (id: string, patch: object): Component => ({ ...(CONTENT.components[id] as Component), ...patch });

/** Llano de 24×24 con un muro en (20, 20); temporizador corto y batería pequeña para los tests. */
export const C: SimContent = contentWithWalls(24, 24, [[20, 20]], {
  components: {
    ...CONTENT.components,
    timer: comp('timer', { delay: 3, period: 5 }),
    battery: comp('battery', { charge: 1000 }),
  },
});
export const DAY = 50; // con ticksPerDay = 100, mediodía
export const NIGHT = 95;
export const SYSTEMS = [updateTraps];
export const kindOf = (id: string): number => C.componentOrder.indexOf(id);

export type Rig = { world: World; ctx: TickCtx; events: SimEvent[] };

export function rig(at = DAY, content: SimContent = C): Rig {
  const world = createWorld(7, content);
  world.tick = at;
  world.player.x = 1.5;
  world.player.y = 22.5;
  return { world, ctx: createCtx(world, content), events: [] };
}

export function step(r: Rig, n = 1): void {
  for (let i = 0; i < n; i++) {
    tick(r.world, r.ctx, SYSTEMS);
    r.events.push(...r.ctx.events);
  }
}

/** Coloca acercando al jugador por debajo del tile (sin pisarlo) y lo devuelve a su esquina. Devuelve el id. */
export function place(r: Rig, component: string, x: number, y: number, x2 = x, y2 = y): number {
  r.world.player.x = x + 0.5;
  r.world.player.y = y + 1.5;
  const command = { type: 'trapPlace', component, x, y, x2, y2 } as const;
  stockFor(r.world, r.ctx, command);
  applyCommand(r.world, command);
  step(r);
  r.world.player.x = 1.5;
  r.world.player.y = 22.5;
  const t = r.world.traps;
  return t.id[t.count - 1] ?? 0;
}

export function wire(r: Rig, from: number, to: number, port = 'in'): void {
  const t = r.world.traps;
  const row = trapRow(t, to);
  r.world.player.x = (t.x[row] ?? 0) + 0.5;
  r.world.player.y = (t.y[row] ?? 0) + 1.5;
  applyCommand(r.world, { type: 'trapWire', from, to, port });
  step(r);
  r.world.player.x = 1.5;
  r.world.player.y = 22.5;
}

export const out = (r: Rig, id: number): number => r.world.traps.out[trapRow(r.world.traps, id)] ?? -1;
export const armed = (r: Rig, id: number): number => r.world.traps.armed[trapRow(r.world.traps, id)] ?? -1;
export const of = (r: Rig, type: string): SimEvent[] => r.events.filter((e) => e.type === type);

/** Pone la luz de la celda del tile (x, y) (el campo se rehace en updateFields, que aquí no corre). */
export function setLight(r: Rig, x: number, y: number, level: number): void {
  fieldScratch(r.world.fields).light[cellOf(r.world.fields, x, y)] = level;
}

/** Batería colocada y cableada al puerto power de `to`. */
export function power(r: Rig, to: number, x: number, y: number): number {
  const b = place(r, 'battery', x, y);
  wire(r, b, to, 'power');
  return b;
}
