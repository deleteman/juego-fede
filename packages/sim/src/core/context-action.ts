// Acción contextual: qué haría el botón grande sobre el tile al que mira el jugador. Pura y sin asignaciones;
// corre en el hilo principal sobre el snapshot, pero las reglas viven aquí (la sim igualmente valida el comando).
import { HANDS, type Content } from '@barbecho/content';
import { calendarAt, createCalendar } from './calendar';
import { FARM_FLAG, GROUND_FLAG, NODE_CROP, PLAYER_FLAG, SNAP_FLAG, type SnapshotFrame } from './snapshot';
import { farmTables } from '../systems/farm-tables';
import { fireTables } from '../systems/fire-tables';
import { storageTables } from '../systems/storage-tables';
import { verbBit, verbMask } from '../systems/tool-verbs';
import { apartBySite, isBuilt, NO_SITE, shelterAt, siteAtTile, siteDef } from '../world/sites';

export const CONTEXT = {
  none: 0,
  till: 1,
  plant: 2,
  water: 3,
  harvest: 4,
  pickup: 5,
  open: 6,
  sleep: 7,
  lime: 9,
  ignite: 10,
  /** Caben varias de CHOICE en el tile: el botón abre un menú para elegir. */
  choose: 11,
  /** Hay un zombie al alcance del arma cuerpo a cuerpo en mano: golpear hacia (x, y). */
  attack: 12,
  /** Un zombie tiene agarrado al jugador: forcejear. */
  struggle: 13,
  /** Hay un árbol en pie y el hacha en mano: un hachazo. */
  chop: 14,
  /** Hay un solar sin terminar en el tile y las manos libres: aportar leña o martillar. */
  build: 15,
} as const;
export type ContextKind = (typeof CONTEXT)[keyof typeof CONTEXT];

/** Bits de `choices`: lo que se puede hacer en un tile de suelo vacío. */
export const CHOICE = { till: 1 << 0, lime: 1 << 1, ignite: 1 << 2 } as const;

export type PlaceKind = 'store' | 'station' | 'vendor';
export type Place = { readonly id: string; readonly kind: PlaceKind; readonly x: number; readonly y: number };

/**
 * Lo que el lector rellena in place. `place` solo vale con `open`; (x, y) es el tile sobre el que actuar;
 * `choices` (bits de CHOICE) dice qué cabe en el tile cuando `kind` es till, lime, ignite o choose.
 */
export type ContextAction = { kind: ContextKind; x: number; y: number; place: Place | null; choices: number };

export function createContextAction(): ContextAction {
  return { kind: CONTEXT.none, x: -1, y: -1, place: null, choices: 0 };
}

type Tables = {
  readonly places: readonly Place[];
  readonly bySeason: readonly (readonly string[])[];
  /** Índice + 1 en itemOrder (como en el snapshot) de la cal y de las cerillas. */
  readonly limeItem: number;
  readonly fireItem: number;
};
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
  const items = storageTables(content).items;
  const orderOf = (id: string): number => (items.get(id)?.order ?? -1) + 1;
  const t = { places, bySeason, limeItem: orderOf(content.mycelium.lime.item), fireItem: orderOf(content.fire.item) };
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

/** true si la mochila del frame lleva al menos una unidad del objeto (índice + 1 en itemOrder). */
function carries(frame: Readonly<SnapshotFrame>, item: number): boolean {
  if (item === 0) return false;
  for (let j = 0; j < frame.backpackCount; j++) if (frame.bpItem[j] === item && (frame.bpQty[j] ?? 0) > 0) return true;
  return false;
}

/** true si algún zombie del frame está a `reach` tiles o menos del jugador. */
function zombieWithin(frame: Readonly<SnapshotFrame>, content: Content, reach: number): boolean {
  const a = frame.agents;
  const r2 = reach * reach;
  const px = Math.floor(frame.playerX);
  const py = Math.floor(frame.playerY);
  for (let i = 0; i < a.count; i++) {
    const x = a.x[i] ?? 0;
    const y = a.y[i] ?? 0;
    const dx = x - frame.playerX;
    const dy = y - frame.playerY;
    // Al otro lado de un muro alzado no se le golpea (la sim lo rechazaría).
    if (dx * dx + dy * dy <= r2 && !apartBySite(frame.sites, content, px, py, Math.floor(x), Math.floor(y)))
      return true;
  }
  return false;
}

const PICKUP = verbBit('pickup');
const HARVEST = verbBit('harvest');
const WATER = verbBit('water');
const PLANT = verbBit('plant');
const TILL = verbBit('till');
const CHOP = verbBit('chop');
const LIME = verbBit('lime');
const IGNITE = verbBit('ignite');
const BUILD = verbBit('build');

const KIND_OF_CHOICE: readonly ContextKind[] = [
  CONTEXT.none,
  CONTEXT.till,
  CONTEXT.lime,
  CONTEXT.choose,
  CONTEXT.ignite,
];

function set(out: ContextAction, kind: ContextKind, x: number, y: number, place: Place | null): ContextAction {
  out.choices = 0;
  out.kind = kind;
  out.x = x;
  out.y = y;
  out.place = place;
  return out;
}

/**
 * Qué toca en (tx, ty): un lugar en ese tile se abre; si no, la labor de granja que admite el tile
 * (recoger, cosechar, regar, sembrar) o, en suelo vacío o un nodo, lo que quepa entre labrar, encalar (con cal)
 * y prender (con cerillas, si arde): una sola se hace, varias se eligen; si no hay ninguna, el lugar más cercano al alcance;
 * y sin nada de eso, de noche refugiarse si la cama de un refugio queda a alcance. La huella de un solar sin
 * terminar ofrece levantar con las manos.
 * Antes que todo eso: agarrado, forcejear; con un arma cuerpo a cuerpo en mano y un zombie a su alcance, golpear.
 * Solo se ofrecen las labores que admite la herramienta en mano (`tool`, content farm.tools); si el estado del tile
 * pide una que no admite, ese tile no ofrece nada y se pasa al lugar cercano, a dormir o a silbar.
 */
export function contextAction(
  frame: Readonly<SnapshotFrame>,
  content: Content,
  tx: number,
  ty: number,
  out: ContextAction,
  tool: string = HANDS,
): ContextAction {
  if ((frame.flags & SNAP_FLAG.sleeping) !== 0) return set(out, CONTEXT.none, -1, -1, null);
  if ((frame.playerFlags & PLAYER_FLAG.grabbed) !== 0) return set(out, CONTEXT.struggle, -1, -1, null);
  const w = content.weapons[tool];
  if (w?.delivery === 'melee' && zombieWithin(frame, content, w.reachTiles))
    return set(out, CONTEXT.attack, tx, ty, null);
  const { places } = tables(content);
  for (const p of places) if (p.x === tx && p.y === ty) return set(out, CONTEXT.open, tx, ty, p);

  const reach = content.farm.reach;
  const px = frame.playerX;
  const py = frame.playerY;
  const inside = tx >= 0 && ty >= 0 && tx < frame.width && ty < frame.height;
  const verbs = verbMask(content, tool);
  // Al centro del tile (como farm-commands y tool-commands): el alcance es el mismo hacia los cuatro lados.
  const near = Math.hypot(px - tx - 0.5, py - ty - 0.5) <= reach;
  // La huella de un solar no se labra ni se siembra: sin terminar se levanta (con las manos); en pie, nada.
  const site = inside ? siteAtTile(content, tx, ty) : NO_SITE;
  if (site !== NO_SITE && near && (verbs & BUILD) !== 0) {
    const d = siteDef(content, site);
    if (d !== undefined && !isBuilt(d, frame.sites.stage[site] ?? 0)) return set(out, CONTEXT.build, tx, ty, null);
  }
  if (inside && site === NO_SITE && verbs !== 0 && near) {
    const i = ty * frame.width + tx;
    const flags = frame.farmFlags[i] ?? 0;
    const crop = frame.farmCrop[i] ?? 0;
    const node = crop === NODE_CROP;
    const ground = frame.ground[i] ?? 0;
    const felled = (ground & GROUND_FLAG.felled) !== 0;
    if ((content.terrain.tree[i] ?? 0) !== 0 && !felled) {
      // Un árbol en pie: con el hacha se tala; con otra cosa el tile no ofrece nada.
      if ((verbs & CHOP) !== 0) return set(out, CONTEXT.chop, tx, ty, null);
    }
    // Lo que pide el tile por su estado; si la herramienta no lo admite, el tile no ofrece nada (ni lo de debajo).
    let busy = false;
    if ((flags & FARM_FLAG.pile) !== 0) {
      if ((verbs & PICKUP) !== 0) return set(out, CONTEXT.pickup, tx, ty, null);
      busy = true;
    } else if (!node && crop !== 0) {
      const ripe = (flags & FARM_FLAG.stageMask) === 3;
      if (ripe && (verbs & HARVEST) !== 0) return set(out, CONTEXT.harvest, tx, ty, null);
      if (!ripe && (verbs & WATER) !== 0) return set(out, CONTEXT.water, tx, ty, null);
      busy = true;
    } else if (!node && (flags & FARM_FLAG.tilled) !== 0) {
      if ((verbs & PLANT) !== 0) return set(out, CONTEXT.plant, tx, ty, null);
      busy = true;
    }
    // Suelo sin labrar (o los restos marchitos) o un nodo: un nodo no se labra, pero se encala o se quema.
    const t = tables(content);
    const ft = farmTables(content);
    const tillable = ft.tillable[i] === 1 || (felled && ft.soilTillable[i] === 1);
    let choices = 0;
    if (!busy && !node && (verbs & TILL) !== 0 && tillable) choices |= CHOICE.till;
    if (!busy && (verbs & LIME) !== 0 && carries(frame, t.limeItem)) choices |= CHOICE.lime;
    const burnable =
      (flags & FARM_FLAG.withered) !== 0 ||
      ((felled ? fireTables(content).soilFuel[i] : fireTables(content).staticFuel[i]) ?? 0) > 0;
    const lit = (ground & (GROUND_FLAG.burning | GROUND_FLAG.ash)) !== 0;
    if (!busy && (verbs & IGNITE) !== 0 && burnable && !lit && carries(frame, t.fireItem)) choices |= CHOICE.ignite;
    if (choices !== 0) {
      set(out, KIND_OF_CHOICE[choices] ?? CONTEXT.choose, tx, ty, null);
      out.choices = choices;
      return out;
    }
  }

  // De noche junto a la cama de un refugio, dormir gana al lugar cercano; apuntar la cocina la abre.
  const night = (frame.flags & SNAP_FLAG.night) !== 0;
  if (night && canShelter(frame, content)) return set(out, CONTEXT.sleep, -1, -1, null);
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
  return set(out, CONTEXT.none, -1, -1, null);
}

/** true si el jugador está a alcance de la cama de un solar con refugio: solo ahí se puede dormir. */
export function canShelter(frame: Readonly<SnapshotFrame>, content: Content): boolean {
  return shelterAt(content, frame.playerX, frame.playerY) !== NO_SITE;
}
