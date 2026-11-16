// Acción contextual: qué haría el botón grande sobre el tile al que mira el jugador. Pura y sin asignaciones;
// corre en el hilo principal sobre el snapshot, pero las reglas viven aquí (la sim igualmente valida el comando).
import type { Content } from '@barbecho/content';
import { calendarAt, createCalendar } from './calendar';
import { FARM_FLAG, NODE_CROP, SNAP_FLAG, type SnapshotFrame } from './snapshot';
import { farmTables } from '../systems/farm-tables';

export const CONTEXT = {
  none: 0,
  till: 1,
  plant: 2,
  water: 3,
  harvest: 4,
  pickup: 5,
  open: 6,
  sleep: 7,
  whistle: 8,
} as const;
export type ContextKind = (typeof CONTEXT)[keyof typeof CONTEXT];

export type PlaceKind = 'store' | 'station' | 'vendor';
export type Place = { readonly id: string; readonly kind: PlaceKind; readonly x: number; readonly y: number };

/** Lo que el lector rellena in place. `place` solo vale con `open`; (x, y) es el tile sobre el que actuar. */
export type ContextAction = { kind: ContextKind; x: number; y: number; place: Place | null };

export function createContextAction(): ContextAction {
  return { kind: CONTEXT.none, x: -1, y: -1, place: null };
}

type Tables = { readonly places: readonly Place[]; readonly bySeason: readonly (readonly string[])[] };
const cache = new WeakMap<Content, Tables>();

function tables(content: Content): Tables {
  const hit = cache.get(content);
  if (hit !== undefined) return hit;
  const places: Place[] = [];
  const add = (id: string, kind: PlaceKind, [x, y]: readonly [number, number]): void => {
    places.push({ id, kind, x, y });
  };
  for (const s of Object.values(content.stores)) if (s.role === 'placed') add(s.id, 'store', s.position);
  for (const s of Object.values(content.stations)) add(s.id, 'station', s.position);
  for (const v of Object.values(content.vendors)) add(v.id, 'vendor', v.position);
  const ft = farmTables(content);
  const bySeason = [0, 1, 2, 3].map((season) =>
    content.cropOrder.filter((id) => ((ft.crops.get(id)?.seasonMask ?? 0) & (1 << season)) !== 0),
  );
  const t = { places, bySeason };
  cache.set(content, t);
  return t;
}

/** Almacenes fijos, estaciones y vendedores: lo que se abre con el botón. */
export function placesOf(content: Content): readonly Place[] {
  return tables(content).places;
}

const cal = createCalendar();

/** Cultivos que se pueden sembrar en la estación del tick, en el orden de content.cropOrder. */
export function cropsInSeason(content: Content, tick: number): readonly string[] {
  calendarAt(tick, content.config, cal);
  return tables(content).bySeason[cal.season] ?? [];
}

/** Monedas por unidad que paga el vendedor, o null si no lo compra. */
export function sellPrice(content: Content, vendorId: string, itemId: string): number | null {
  const vendor = content.vendors[vendorId];
  const item = content.items[itemId];
  if (vendor === undefined || item === undefined || !vendor.buys.includes(item.kind)) return null;
  return Math.round(item.baseValue * vendor.priceFactor);
}

function set(out: ContextAction, kind: ContextKind, x: number, y: number, place: Place | null): ContextAction {
  out.kind = kind;
  out.x = x;
  out.y = y;
  out.place = place;
  return out;
}

/**
 * Qué toca en (tx, ty): un lugar en ese tile se abre; si no, la labor de granja que admite el tile
 * (recoger, cosechar, regar, sembrar, labrar); si no hay ninguna, el lugar más cercano al alcance;
 * y sin nada de eso, de noche refugiarse y de día silbar (cualquier cosa que suene es una herramienta).
 */
export function contextAction(
  frame: Readonly<SnapshotFrame>,
  content: Content,
  tx: number,
  ty: number,
  out: ContextAction,
): ContextAction {
  if ((frame.flags & SNAP_FLAG.sleeping) !== 0) return set(out, CONTEXT.none, -1, -1, null);
  const { places } = tables(content);
  for (const p of places) if (p.x === tx && p.y === ty) return set(out, CONTEXT.open, tx, ty, p);

  const reach = content.farm.reach;
  const px = frame.playerX;
  const py = frame.playerY;
  const inside = tx >= 0 && ty >= 0 && tx < frame.width && ty < frame.height;
  if (inside && Math.hypot(px - tx, py - ty) <= reach) {
    const i = ty * frame.width + tx;
    const flags = frame.farmFlags[i] ?? 0;
    const crop = frame.farmCrop[i] ?? 0;
    if ((flags & FARM_FLAG.pile) !== 0) return set(out, CONTEXT.pickup, tx, ty, null);
    // Un nodo de micelio ocupa la casilla: no se labra ni se siembra (la cal y el fuego llegan en la 2.5b).
    if (crop !== NODE_CROP) {
      if (crop !== 0 && (flags & FARM_FLAG.stageMask) === 3) return set(out, CONTEXT.harvest, tx, ty, null);
      if (crop !== 0) return set(out, CONTEXT.water, tx, ty, null);
      if ((flags & FARM_FLAG.tilled) !== 0) return set(out, CONTEXT.plant, tx, ty, null);
      if (farmTables(content).tillable[i] === 1) return set(out, CONTEXT.till, tx, ty, null);
    }
  }

  let best: Place | null = null;
  let bestD = reach;
  for (const p of places) {
    const d = Math.hypot(px - p.x, py - p.y);
    if (d <= bestD) {
      best = p;
      bestD = d;
    }
  }
  if (best !== null) return set(out, CONTEXT.open, best.x, best.y, best);
  return set(out, (frame.flags & SNAP_FLAG.night) !== 0 ? CONTEXT.sleep : CONTEXT.whistle, -1, -1, null);
}
