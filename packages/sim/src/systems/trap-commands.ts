// Colocar, cablear, retirar, rearmar y probar componentes (ADR 0005). Colocar gasta el `cost` de content de la mochila
// (el cable trampa, por casilla) y retirar lo devuelve; lo que no cabe en la mochila queda en el suelo.
import type { Content } from '@barbecho/content';
import { isNightAt } from '../core/calendar';
import type { TickCtx } from '../tick';
import { lightOf, removeLight } from '../world/fields';
import { NO_TILE, unitsOf } from '../world/storage';
import { treeLayers } from '../world/trees';
import { portIndex, removeTrapRow, trapRow, type Traps } from '../world/traps';
import { markTrapsDirty, reaches, trapScratch, tripwireTiles } from '../world/traps-graph';
import type { World } from '../world/world';
import type { Command } from '../core/commands';
import { storageTables } from './storage-tables';
import { depositOutput, takeUnits } from './storage-ops';
import { TRAP_EVENTS } from './traps';

/** Motivo de `trap.rejected` (actors[0]); la Crónica lo lee como `chronicle.trap.rejected.<clave>`. */
export const TRAP_REJECT = {
  unknown: 0,
  full: 1,
  outOfMap: 2,
  blocked: 3,
  occupied: 4,
  far: 5,
  tripwire: 6,
  noNode: 7,
  port: 8,
  length: 9,
  cycle: 10,
  duplicate: 11,
  wiresFull: 12,
  notRope: 13,
  armed: 14,
  cost: 15,
  night: 16,
  notSensor: 17,
  disarmed: 18,
} as const;

/** Clave de texto de cada motivo, en el orden de TRAP_REJECT. */
export const TRAP_REJECT_KEYS = [
  'unknown',
  'full',
  'out-of-map',
  'blocked',
  'occupied',
  'far',
  'tripwire',
  'no-node',
  'port',
  'length',
  'cycle',
  'duplicate',
  'wires-full',
  'not-rope',
  'armed',
  'cost',
  'night',
  'not-sensor',
  'disarmed',
] as const;

type Of<T extends Command['type']> = Extract<Command, { type: T }>;

const ROPE = new Set(['pressure-plate', 'tripwire', 'pit', 'blade']);
/** Sensores que se prueban a mano: la cuerda da su pulso, la fotocélula se tapa `traps.testTicks`. */
const ROPE_SENSORS = new Set(['pressure-plate', 'tripwire']);

const behaviorOf = (content: Content, t: Traps, r: number): string =>
  content.components[content.componentOrder[t.kind[r] ?? 0] ?? '']?.behavior ?? '';

function reject(ctx: TickCtx, reason: number): void {
  ctx.emit({ type: TRAP_EVENTS.rejected, actors: [reason], cause: null });
}

/** ¿Está el centro del tile (x, y) al alcance del jugador? */
function inReach(world: World, ctx: TickCtx, x: number, y: number): boolean {
  const dx = x + 0.5 - world.player.x;
  const dy = y + 0.5 - world.player.y;
  const r = ctx.content.farm.reach;
  return dx * dx + dy * dy <= r * r;
}

const tileOf = (t: Traps, r: number, width: number): number => (t.y[r] ?? 0) * width + (t.x[r] ?? 0);

export function applyTrapPlace(world: World, ctx: TickCtx, c: Of<'trapPlace'>): void {
  const content = ctx.content;
  const t = world.traps;
  const kind = content.componentOrder.indexOf(c.component);
  const def = content.components[c.component];
  if (kind < 0 || def === undefined) return reject(ctx, TRAP_REJECT.unknown);
  if (t.count >= t.capacity) return reject(ctx, TRAP_REJECT.full);
  const { width, height } = content.terrain;
  const tripwire = def.behavior === 'tripwire';
  const x2 = tripwire ? c.x2 : c.x;
  const y2 = tripwire ? c.y2 : c.y;
  const inMap = (x: number, y: number): boolean =>
    Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height;
  if (!inMap(c.x, c.y) || !inMap(x2, y2)) return reject(ctx, TRAP_REJECT.outOfMap);
  if (!inReach(world, ctx, c.x, c.y)) return reject(ctx, TRAP_REJECT.far);
  if (tripwire) {
    const span = Math.max(Math.abs(x2 - c.x), Math.abs(y2 - c.y));
    if (span < 1 || span > content.traps.tripwireLength) return reject(ctx, TRAP_REJECT.tripwire);
  }
  const s = trapScratch(t, content);
  const blocked = treeLayers(world.trees, content).blocked;
  const count = tripwireTiles(c.x, c.y, x2, y2, width, s.tiles);
  for (let k = 0; k < count; k++) {
    const tile = s.tiles[k] ?? 0;
    if (blocked[tile] === 1) return reject(ctx, TRAP_REJECT.blocked);
    if ((s.tileNode[tile] ?? 0) !== 0) return reject(ctx, TRAP_REJECT.occupied);
  }
  const backpack = storageTables(content).carried;
  for (const a of def.cost) {
    if (unitsOf(world.storage, a.item, backpack, NO_TILE) < a.qty * count) return reject(ctx, TRAP_REJECT.cost);
  }
  for (const a of def.cost) takeUnits(world.storage, a.item, backpack, NO_TILE, a.qty * count);
  const r = t.count++;
  t.kind[r] = kind;
  t.x[r] = c.x;
  t.y[r] = c.y;
  t.x2[r] = x2;
  t.y2[r] = y2;
  t.armed[r] = 1;
  t.out[r] = 0;
  t.inPrev[r] = 0;
  t.counter[r] = 0;
  t.charge[r] = def.behavior === 'battery' ? def.charge : 0;
  t.id[r] = t.nextId++;
  t.cause[r] = ctx.emit({ type: TRAP_EVENTS.placed, actors: [kind, c.y * width + c.x], cause: null });
  markTrapsDirty(t);
}

export function applyTrapWire(world: World, ctx: TickCtx, c: Of<'trapWire'>): void {
  const content = ctx.content;
  const t = world.traps;
  const from = trapRow(t, c.from);
  const to = trapRow(t, c.to);
  if (from < 0 || to < 0) return reject(ctx, TRAP_REJECT.noNode);
  const fromDef = content.components[content.componentOrder[t.kind[from] ?? 0] ?? ''];
  const toDef = content.components[content.componentOrder[t.kind[to] ?? 0] ?? ''];
  if (fromDef === undefined || toDef === undefined) return reject(ctx, TRAP_REJECT.noNode);
  const port = portIndex(toDef.behavior, c.port, 'draw' in toDef);
  // Una batería solo alimenta (puerto power); el resto solo da señal.
  if (port < 0 || (fromDef.behavior === 'battery') !== (c.port === 'power')) return reject(ctx, TRAP_REJECT.port);
  if (!inReach(world, ctx, t.x[to] ?? 0, t.y[to] ?? 0)) return reject(ctx, TRAP_REJECT.far);
  const dx = (t.x[to] ?? 0) - (t.x[from] ?? 0);
  const dy = (t.y[to] ?? 0) - (t.y[from] ?? 0);
  const max = content.traps.wireLength;
  if (dx * dx + dy * dy > max * max) return reject(ctx, TRAP_REJECT.length);
  for (let w = 0; w < t.wireCount; w++) {
    if (t.wireFrom[w] === from && t.wireTo[w] === to && t.wirePort[w] === port) {
      return reject(ctx, TRAP_REJECT.duplicate);
    }
  }
  if (t.wireCount >= t.wireCapacity) return reject(ctx, TRAP_REJECT.wiresFull);
  if (reaches(t, to, from)) return reject(ctx, TRAP_REJECT.cycle);
  const w = t.wireCount++;
  t.wireFrom[w] = from;
  t.wireTo[w] = to;
  t.wirePort[w] = port;
  t.counter[to] = 0; // un temporizador que latía solo empieza de cero al recibir entrada
  ctx.emit({ type: TRAP_EVENTS.wired, actors: [t.kind[from] ?? 0, t.kind[to] ?? 0, port], cause: null });
  markTrapsDirty(t);
}

export function applyTrapRemove(world: World, ctx: TickCtx, c: Of<'trapRemove'>): void {
  const t = world.traps;
  const r = trapRow(t, c.id);
  if (r < 0) return reject(ctx, TRAP_REJECT.noNode);
  if (!inReach(world, ctx, t.x[r] ?? 0, t.y[r] ?? 0)) return reject(ctx, TRAP_REJECT.far);
  const content = ctx.content;
  const width = content.terrain.width;
  const tile = tileOf(t, r, width);
  const def = content.components[content.componentOrder[t.kind[r] ?? 0] ?? ''];
  const tiles = tripwireTiles(
    t.x[r] ?? 0,
    t.y[r] ?? 0,
    t.x2[r] ?? 0,
    t.y2[r] ?? 0,
    width,
    trapScratch(t, content).tiles,
  );
  if (def?.behavior === 'spotlight' && t.out[r] === 1) {
    removeLight(world.fields, lightOf(world.fields, t.cause[r] ?? 0));
  }
  const actors = [t.kind[r] ?? 0, tile];
  removeTrapRow(t, r);
  const id = ctx.emit({ type: TRAP_EVENTS.removed, actors, cause: null });
  for (const a of def?.cost ?? []) depositOutput(world, ctx, a.item, a.qty * tiles, tile, id);
}

/** Prueba de día: el sensor se dispara a mano y la cadena hace lo que haría de noche (lo evalúa traps.ts). */
export function applyTrapTest(world: World, ctx: TickCtx, c: Of<'trapTest'>): void {
  const content = ctx.content;
  const t = world.traps;
  const r = trapRow(t, c.id);
  if (r < 0) return reject(ctx, TRAP_REJECT.noNode);
  const b = behaviorOf(content, t, r);
  const rope = ROPE_SENSORS.has(b);
  if (!rope && b !== 'photocell') return reject(ctx, TRAP_REJECT.notSensor);
  if (isNightAt(world.tick, content.config)) return reject(ctx, TRAP_REJECT.night);
  if (rope && t.armed[r] !== 1) return reject(ctx, TRAP_REJECT.disarmed);
  if (!inReach(world, ctx, t.x[r] ?? 0, t.y[r] ?? 0)) return reject(ctx, TRAP_REJECT.far);
  t.counter[r] = rope ? 1 : content.traps.testTicks;
  t.cause[r] = ctx.emit({
    type: TRAP_EVENTS.tested,
    actors: [t.kind[r] ?? 0, tileOf(t, r, content.terrain.width)],
    cause: null,
  });
}

export function applyTrapRearm(world: World, ctx: TickCtx, c: Of<'trapRearm'>): void {
  const content = ctx.content;
  const t = world.traps;
  const r = trapRow(t, c.id);
  if (r < 0) return reject(ctx, TRAP_REJECT.noNode);
  if (!ROPE.has(behaviorOf(content, t, r))) return reject(ctx, TRAP_REJECT.notRope);
  if (t.armed[r] === 1) return reject(ctx, TRAP_REJECT.armed);
  if (!inReach(world, ctx, t.x[r] ?? 0, t.y[r] ?? 0)) return reject(ctx, TRAP_REJECT.far);
  t.armed[r] = 1;
  t.out[r] = 0; // el foso se cierra
  ctx.emit({ type: TRAP_EVENTS.rearmed, actors: [t.kind[r] ?? 0, tileOf(t, r, content.terrain.width)], cause: null });
}
