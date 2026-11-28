// Micelio: la esporulación de cada casilla se acerca cada hora a un objetivo que fijan humedad, sombra,
// materia orgánica, esporas en el aire y la red de vecinos. Las casillas que saturan esperan; la red fructifica
// de a un nodo (uno al azar entre las que están a la vista cada node.minHoursBetween), que tira de la red de alrededor y suelta esporas.
// Toca: farm (lee humedad y restos; un nodo se come la cosecha), corpses (las pilas son materia orgánica; la cal las limpia), fields (lee y escribe esporas en el aire),
// zombies (siguen el gradiente de esporas: el nodo los atrae sin tocar su código).
import type { Content } from '@barbecho/content';
import { calendarAt, createCalendar, ticksPerHour } from '../core/calendar';
import type { TickCtx } from '../tick';
import { TILLED } from '../world/farm';
import { nodeAt, removeNode, type Mycelium } from '../world/mycelium';
import { NO_EVENT, type World } from '../world/world';
import { farmTables, openAt, type FarmTables } from './farm-tables';
import { WITHER, witherCrop } from './farm';
import { treeLayers } from '../world/trees';
import { clearCorpses } from './corpses';

export const MYCELIUM_EVENTS = { node: 'mycelium.node', limed: 'mycelium.limed', cleared: 'mycelium.cleared' } as const;

/** Qué mató un nodo (actors[1] de `mycelium.cleared`). */
export const CLEARED_BY = { lime: 0, fire: 1 } as const;

/** Lo que más empujó a la casilla a saturar (actors[1] de `mycelium.node`). */
export const NODE_REASON = {
  moisture: 0,
  shade: 1,
  organic: 2,
  airborne: 3,
  network: 4,
  puddle: 5,
  corpses: 6,
} as const;
const REASONS = 7;

const cal = createCalendar();
/** Por rejilla, creado una vez: la esporulación de la hora anterior (los vecinos se leen de aquí) y las casillas saturadas que esperan. */
type Scratch = { prev: Float32Array; waiting: Uint16Array };
const scratch = new WeakMap<Mycelium, Scratch>();
/** Términos positivos del objetivo de la última casilla evaluada, en el orden de NODE_REASON. */
const terms = new Float64Array(REASONS);
/** Salida de targetAt: un double devuelto se encaja en cada llamada (sim.md). */
const out = new Float64Array(1);
/** Margen bajo la saturación en el que espera una casilla saturada que aún no ha brotado. */
const WAIT = 1e-3;

function seasonRate(content: Content, season: number): number {
  const r = content.mycelium.seasonRate;
  return season === 0 ? r.spring : season === 1 ? r.summer : season === 2 ? r.autumn : r.winter;
}

export function updateMycelium(world: World, ctx: TickCtx): void {
  const { config, mycelium: p } = ctx.content;
  const tph = ticksPerHour(config.ticksPerDay);
  if (world.tick % tph !== 0) return;
  calendarAt(world.tick, config, cal);
  const m = world.mycelium;
  const n = m.width * m.height;
  if (m.limeCount > 0) wearLime(m, n); // la cal se gasta también en invierno
  const rate = p.approachPerHour * seasonRate(ctx.content, cal.season);
  if (rate === 0) return; // el hongo duerme: ni cambia, ni brota, ni suelta esporas
  let sc = scratch.get(m);
  if (sc?.prev.length !== n) {
    sc = { prev: new Float32Array(n), waiting: new Uint16Array(n) };
    scratch.set(m, sc);
  }
  const { prev, waiting: wait } = sc;
  for (let i = 0; i < n; i++) prev[i] = m.spore[i] ?? 0;

  const ft = farmTables(ctx.content);
  const cleared = treeLayers(world.trees, ctx.content).cleared;
  const sat = p.saturation;
  let waiting = 0;
  for (let i = 0; i < n; i++) {
    const s = prev[i] ?? 0;
    if (s >= sat) continue; // nodo: se queda saturado
    if (m.lime[i] === 0) targetAt(world, ctx, ft, prev, i);
    else out[0] = 0; // encalado: la esporulación solo baja
    const next = s + ((out[0] ?? 0) - s) * rate;
    if (next < sat - WAIT) {
      m.spore[i] = next;
      continue;
    }
    m.spore[i] = sat - WAIT;
    // Un tronco, un muro o lo que tapa una copa saturan y alimentan la red, pero no brotan: el nodo no se vería.
    if (openAt(ft, cleared, i)) wait[waiting++] = i;
  }

  const rested = m.lastSprout === 0 || world.tick + 1 - m.lastSprout >= p.node.minHoursBetween * tph;
  if (waiting > 0 && rested && m.nodeCount < p.node.max) {
    // Una tirada por nodo, no por casilla: un u32 ≥ 2³¹ devuelto se encaja (sim.md).
    const chosen = wait[ctx.rng.for('mycelium').nextU32() % waiting] ?? 0;
    targetAt(world, ctx, ft, prev, chosen); // deja en `terms` los motivos de la elegida
    sprout(world, ctx, chosen);
  }

  // Cada nodo suelta esporas al aire de su celda; el viento y fields las llevan.
  const f = world.fields;
  for (let k = 0; k < m.nodeCount; k++) {
    const t = m.nodeTile[k] ?? 0;
    const x = t % m.width;
    const cx = Math.min(f.cellsW - 1, (x / f.cellTiles) | 0);
    const cy = Math.min(f.cellsH - 1, ((t - x) / m.width / f.cellTiles) | 0);
    const c = cy * f.cellsW + cx;
    f.spores[c] = (f.spores[c] ?? 0) + p.node.sporesPerHour;
  }
}

/** Una hora menos de cal en cada tile encalado. */
function wearLime(m: Mycelium, n: number): void {
  let count = 0;
  for (let i = 0; i < n; i++) {
    const h = m.lime[i] ?? 0;
    if (h === 0) continue;
    m.lime[i] = h - 1;
    if (h > 1) count++;
  }
  m.limeCount = count;
}

/**
 * Mata el nodo del tile `i` si lo hay (cal o fuego): la casilla vuelve a 0 y deja de soltar esporas.
 * Emite `mycelium.cleared` con `cause`; devuelve si había nodo.
 */
/** Encala el cuadrado de `radius` casillas alrededor del tile `i`: mata sus nodos y renueva su cal. `cause` = quien encala. */
export function limeArea(world: World, ctx: TickCtx, i: number, radius: number, cause: number): void {
  const m = world.mycelium;
  const w = m.width;
  const hours = ctx.content.mycelium.lime.hours;
  const x0 = i % w;
  const y0 = (i - x0) / w;
  for (let y = Math.max(0, y0 - radius); y <= Math.min(m.height - 1, y0 + radius); y++) {
    for (let x = Math.max(0, x0 - radius); x <= Math.min(w - 1, x0 + radius); x++) {
      const j = y * w + x;
      clearNodeAt(world, ctx, j, CLEARED_BY.lime, cause);
      clearCorpses(world, ctx, j, CLEARED_BY.lime, cause);
      if (m.lime[j] === 0) m.limeCount++;
      m.lime[j] = hours;
    }
  }
}

export function clearNodeAt(world: World, ctx: TickCtx, i: number, by: number, cause: number): boolean {
  const m = world.mycelium;
  const k = nodeAt(m, i);
  m.spore[i] = 0;
  if (k < 0) return false;
  removeNode(m, k);
  ctx.emit({ type: MYCELIUM_EVENTS.cleared, actors: [i, by], cause });
  return true;
}

/** Objetivo de esporulación del tile `i` en `out[0]` (vecinos leídos de `prev`); sus términos positivos, en `terms`. */
function targetAt(world: World, ctx: TickCtx, ft: FarmTables, prev: Float32Array, i: number): void {
  const p = ctx.content.mycelium;
  const tg = p.target;
  const w = world.mycelium.width;
  const h = world.mycelium.height;
  const f = world.fields;
  const x = i % w;
  const y = (i - x) / w;
  const s = prev[i] ?? 0;
  const moist = world.farm.moisture[i] ?? 0;
  const shade = treeLayers(world.trees, ctx.content).shade[i] ?? 0;
  const cx = Math.min(f.cellsW - 1, (x / f.cellTiles) | 0);
  const cy = Math.min(f.cellsH - 1, (y / f.cellTiles) | 0);
  const air = f.spores[cy * f.cellsW + cx] ?? 0;
  const nb =
    (x > 0 ? (prev[i - 1] ?? 0) : s) +
    (x < w - 1 ? (prev[i + 1] ?? 0) : s) +
    (y > 0 ? (prev[i - w] ?? 0) : s) +
    (y < h - 1 ? (prev[i + w] ?? 0) : s);
  terms[NODE_REASON.moisture] = tg.moisture * moist;
  terms[NODE_REASON.shade] = tg.shade * shade * moist; // la sombra seca no cría hongo
  // Materia orgánica: restos marchitos = 1; un cultivo que se pasa en la planta, lo que lleva pasado.
  // En línea y no en una función: un double devuelto se encaja en cada llamada (sim.md).
  const farm = world.farm;
  const growth = farm.growth[i] ?? 0;
  const organic = farm.tilled[i] === TILLED.withered ? 1 : (farm.crop[i] ?? 0) !== 0 && growth > 1 ? growth - 1 : 0;
  terms[NODE_REASON.organic] = tg.organic * organic;
  // Cadáveres: materia orgánica también; cada uno suma corpses.organic, hasta corpses.organicMax por pila.
  const dead = Math.min((world.corpses.pile[i] ?? 0) * ctx.content.corpses.organic, ctx.content.corpses.organicMax);
  terms[NODE_REASON.corpses] = tg.organic * dead;
  terms[NODE_REASON.airborne] = tg.airborne * air;
  terms[NODE_REASON.network] = (tg.network * nb * moist) / 400;
  terms[NODE_REASON.puddle] = tg.puddle * (farm.puddle[i] ?? 0); // el agua quieta empapa y no deja airear
  let target = -tg.sun * (1 - shade) - tg.drainage * (ft.drainage[i] ?? 0);
  for (let k = 0; k < REASONS; k++) target += terms[k] ?? 0;
  // Math.min/max y no ternarios: un phi entre el double y el Smi de content (targetMax) lo encaja.
  out[0] = Math.min(Math.max(target, 0), p.targetMax);
}

/** Brota un nodo en el tile `i`; el motivo es el término que más empujó y, si fueron restos, su cultivo es la causa. */
function sprout(world: World, ctx: TickCtx, i: number): void {
  const m = world.mycelium;
  const farm = world.farm;
  const node = ctx.content.mycelium.node;
  let reason = 0;
  for (let k = 1; k < REASONS; k++) if ((terms[k] ?? 0) > (terms[reason] ?? 0)) reason = k;
  // Si fueron restos, su cultivo es la causa; si fue una pila de cadáveres, la última muerte.
  const dead = world.corpses.event[i] ?? NO_EVENT;
  const cause =
    reason === NODE_REASON.organic
      ? (farm.plantEvent[i] ?? null)
      : reason === NODE_REASON.corpses && dead !== NO_EVENT
        ? dead
        : null;
  const id = ctx.emit({ type: MYCELIUM_EVENTS.node, actors: [i, reason], cause });
  m.spore[i] = ctx.content.mycelium.saturation;
  m.nodeTile[m.nodeCount] = i;
  m.nodeEvent[m.nodeCount] = id;
  m.nodeCount++;
  m.lastSprout = world.tick + 1;
  const slot = farm.crop[i] ?? 0;
  if (slot !== 0) {
    const order = ctx.content.cropOrder.indexOf(farm.cropIds[slot - 1] ?? '');
    witherCrop(world, ctx, i, order, WITHER.spores, id);
  }
  farm.tilled[i] = TILLED.no; // el nodo ocupa la casilla: ni restos ni labranza
  drainAround(m, i, node.drainRadius, 1 - node.drainFraction);
}

/** El cuerpo fructífero tira de la red: baja la esporulación del cuadrado de radio `r` salvo los nodos. */
function drainAround(m: Mycelium, i: number, r: number, keep: number): void {
  const w = m.width;
  const x0 = i % w;
  const y0 = (i - x0) / w;
  const sat = m.spore[i] ?? 0;
  for (let y = Math.max(0, y0 - r); y <= Math.min(m.height - 1, y0 + r); y++) {
    for (let x = Math.max(0, x0 - r); x <= Math.min(w - 1, x0 + r); x++) {
      const j = y * w + x;
      const s = m.spore[j] ?? 0;
      if (s < sat) m.spore[j] = s * keep;
    }
  }
}
