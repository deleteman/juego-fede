// Qué muestra cada menú (filas, columnas y el comando de cada fila) a partir del snapshot. Puro: se prueba
// sin Phaser. No decide nada del juego: precios, cultivos de temporada y lugares vienen de la sim.
import { SEASONS, type Content, type Translate } from '@barbecho/content';
import {
  calendarAt,
  canShelter,
  CHOICE,
  createCalendar,
  cropsInSeason,
  sellPrice,
  type Command,
  type Place,
  type SnapshotFrame,
} from '@barbecho/sim';
import { costOf, isShort, type Cost } from './cost';

/**
 * Menú abierto: un lugar, el selector de cultivo para el tile (x, y) o el del atardecer.
 * `tool` es la herramienta en mano al abrirlo: viaja en el comando de la labor elegida.
 */
export type OpenMenu =
  | { readonly kind: 'place'; readonly place: Place }
  | { readonly kind: 'plant'; readonly x: number; readonly y: number; readonly tool: string }
  /** Varias labores caben en el tile (bits de CHOICE): el jugador elige. */
  | {
      readonly kind: 'choose';
      readonly x: number;
      readonly y: number;
      readonly choices: number;
      readonly tool: string;
    }
  | { readonly kind: 'dusk' };

/** `command` null y `close` false = fila informativa (no se pulsa). `costs`: chips de coste a la derecha. */
export type MenuRow = { label: string; column: 0 | 1; command: Command | null; close: boolean; costs: readonly Cost[] };
export type MenuModel = { title: string; columns: [string, string] | null; rows: MenuRow[] };

const cal = createCalendar();
const NO_COSTS: readonly Cost[] = [];

function idsOf(record: object): string[] {
  return Object.keys(record).sort();
}

export function buildMenu(open: OpenMenu, frame: Readonly<SnapshotFrame>, content: Content, t: Translate): MenuModel {
  const items = idsOf(content.items);
  const itemName = (i: number): string => t(`item.${items[i - 1] ?? ''}.name`);
  const rows: MenuRow[] = [];
  const row = (label: string, command: Command | null, column: 0 | 1 = 0, close = false): void => {
    rows.push({ label, column, command, close, costs: NO_COSTS });
  };

  if (open.kind === 'dusk') {
    // Solo se duerme junto a la puerta de un refugio (lo dice la sim); lejos, la fila lo cuenta sin despachar.
    if (canShelter(frame, content)) row(t('ui.dusk.sleep'), { type: 'sleep' }, 0, true);
    else row(t('ui.dusk.far'), null);
    row(t('ui.dusk.stay'), null, 0, true);
    return { title: t('ui.dusk.title'), columns: null, rows };
  }

  if (open.kind === 'plant') {
    for (const crop of cropsInSeason(content, frame.tick)) {
      row(t(`crop.${crop}.name`), { type: 'plant', x: open.x, y: open.y, crop, tool: open.tool }, 0, true);
    }
    if (rows.length === 0) {
      calendarAt(frame.tick, content.config, cal);
      row(t('ui.menu.no-crops', { season: t(`season.${SEASONS[cal.season] ?? 'spring'}.definite`) }), null);
    }
    return { title: t('ui.menu.plant'), columns: null, rows };
  }

  if (open.kind === 'choose') {
    const { x, y, choices, tool } = open;
    if ((choices & CHOICE.till) !== 0) row(t('ui.action.till'), { type: 'till', x, y, tool }, 0, true);
    if ((choices & CHOICE.lime) !== 0) row(t('ui.action.lime'), { type: 'lime', x, y, tool }, 0, true);
    if ((choices & CHOICE.ignite) !== 0) row(t('ui.action.ignite'), { type: 'ignite', x, y, tool }, 0, true);
    return { title: t('ui.menu.choose'), columns: null, rows };
  }

  const { place } = open;
  if (place.kind === 'store') {
    const stores = idsOf(content.stores);
    const backpack = stores.find((id) => content.stores[id]?.role === 'carried') ?? '';
    const move = (from: string, to: string, item: number, qty: number): Command => ({
      type: 'move',
      from,
      to,
      item: items[item - 1] ?? '',
      qty,
      x: -1,
      y: -1,
    });
    for (let j = 0; j < frame.backpackCount; j++) {
      const item = frame.bpItem[j] ?? 0;
      const qty = frame.bpQty[j] ?? 0;
      row(t('ui.menu.row', { item: itemName(item), qty }), move(backpack, place.id, item, qty), 0);
    }
    for (let j = 0; j < frame.storedCount; j++) {
      if (stores[(frame.stStore[j] ?? 0) - 1] !== place.id) continue;
      const item = frame.stItem[j] ?? 0;
      const qty = frame.stQty[j] ?? 0;
      row(t('ui.menu.row', { item: itemName(item), qty }), move(place.id, backpack, item, qty), 1);
    }
    for (const column of [0, 1] as const)
      if (!rows.some((r) => r.column === column)) row(t('ui.menu.empty'), null, column);
    const name = t(content.stores[place.id]?.nameKey ?? '');
    return { title: name, columns: [t(content.stores[backpack]?.nameKey ?? ''), name], rows };
  }

  if (place.kind === 'vendor') {
    for (let j = 0; j < frame.backpackCount; j++) {
      const id = items[(frame.bpItem[j] ?? 0) - 1] ?? '';
      const qty = frame.bpQty[j] ?? 0;
      const price = sellPrice(content, place.id, id);
      const params = { item: t(`item.${id}.name`), qty, price: price ?? 0 };
      if (price === null) row(t('ui.menu.not-bought', params), null);
      else row(t('ui.menu.sell', params), { type: 'sell', vendor: place.id, item: id, qty });
    }
    if (rows.length === 0) row(t('ui.menu.empty'), null, 0);
    // Lo que vende, de uno en uno: la sim cobra y rechaza si no llegan las monedas.
    const sells = content.vendors[place.id]?.sells ?? {};
    for (const id of Object.keys(sells).sort()) {
      const price = sells[id] ?? 0;
      const label = t(frame.coins >= price ? 'ui.menu.buy' : 'ui.menu.cant-afford', {
        item: t(`item.${id}.name`),
        price,
      });
      row(label, frame.coins >= price ? { type: 'buy', vendor: place.id, item: id, qty: 1 } : null, 1);
    }
    if (!rows.some((r) => r.column === 1)) row(t('ui.menu.empty'), null, 1);
    const name = t(content.vendors[place.id]?.nameKey ?? '');
    return { title: name, columns: [t('ui.menu.selling'), t('ui.menu.buying')], rows };
  }

  // Estación: sus recetas, y si está trabajando, cuánto le falta.
  const stationName = t(content.stations[place.id]?.nameKey ?? '');
  const stations = idsOf(content.stations);
  for (let j = 0; j < frame.jobCount; j++) {
    if (stations[(frame.jobStation[j] ?? 0) - 1] !== place.id) continue;
    row(t('ui.menu.busy', { station: stationName, hours: frame.jobHours[j] ?? 0 }), null);
  }
  // Cada receta con el chip de lo que pide: si no te alcanza, la fila se atenúa y no se pulsa.
  for (const id of idsOf(content.recipes)) {
    const recipe = content.recipes[id];
    if (recipe?.station !== place.id) continue;
    const costs = recipe.inputs.map((i) => costOf(frame, content, i.item, i.qty));
    const label = t('ui.menu.recipe', { recipe: t(recipe.nameKey), hours: recipe.hours });
    const command: Command | null = costs.some(isShort) ? null : { type: 'process', station: place.id, recipe: id };
    rows.push({ label, column: 0, command, close: false, costs });
  }
  return { title: stationName, columns: null, rows };
}
