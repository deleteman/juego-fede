// Crónica del comercio y el descanso.
import { COMMERCE_EVENTS, COMMERCE_REJECT } from '../../systems/commerce';
import { REST_EVENTS, REST_REJECT } from '../../systems/rest';
import { storageTables } from '../../systems/storage-tables';
import type { ChronicleTemplate } from '../template';

const REJECT_KEYS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(COMMERCE_REJECT).map(([k, v]) => [v, k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)]),
);

export const LIFE_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [COMMERCE_EVENTS.sold]: (e, c) => ({
    key: 'chronicle.item.sold',
    params: {
      item: { key: `item.${storageTables(c).itemOrder[e.actors[0] ?? -1] ?? 'unknown'}.name` },
      count: e.actors[1] ?? 0,
      coins: e.actors[2] ?? 0,
      vendor: { key: `vendor.${Object.keys(c.vendors).sort()[e.actors[3] ?? -1] ?? 'unknown'}.name` },
    },
  }),
  [COMMERCE_EVENTS.bought]: (e, c) => ({
    key: 'chronicle.item.bought',
    params: {
      item: { key: `item.${storageTables(c).itemOrder[e.actors[0] ?? -1] ?? 'unknown'}.name` },
      count: e.actors[1] ?? 0,
      coins: e.actors[2] ?? 0,
      vendor: { key: `vendor.${Object.keys(c.vendors).sort()[e.actors[3] ?? -1] ?? 'unknown'}.name` },
    },
  }),
  [COMMERCE_EVENTS.rejected]: (e) => ({
    key: `chronicle.commerce.rejected.${REJECT_KEYS[e.actors[0] ?? -1] ?? 'unknown'}`,
    params: {},
  }),
  [REST_EVENTS.slept]: (e, c) => ({
    key: e.actors[1] === 1 ? 'chronicle.player.slept.poor' : 'chronicle.player.slept.home',
    params: { site: { key: `site.${c.siteOrder[e.actors[0] ?? -1] ?? 'unknown'}.name` } },
  }),
  [REST_EVENTS.woke]: () => ({ key: 'chronicle.player.woke', params: {} }),
  [REST_EVENTS.rejected]: (e) => ({
    key:
      e.actors[0] === REST_REJECT.grabbed
        ? 'chronicle.rest.rejected.grabbed'
        : e.actors[0] === REST_REJECT.noShelter
          ? 'chronicle.rest.rejected.no-shelter'
          : 'chronicle.rest.rejected',
    params: {},
  }),
};
