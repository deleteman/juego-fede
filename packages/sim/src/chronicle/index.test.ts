import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../core/events';
import { FARM_EVENTS, WITHER } from '../systems/farm';
import { REJECT } from '../systems/farm-commands';
import { COMMERCE_EVENTS, COMMERCE_REJECT } from '../systems/commerce';
import { PROCESS_EVENTS } from '../systems/processing';
import { REST_EVENTS } from '../systems/rest';
import { PROCESS_REJECT } from '../systems/processing-commands';
import { STORAGE_REJECT } from '../systems/storage-commands';
import { STORAGE_EVENTS } from '../systems/storage-ops';
import { WEATHER_EVENTS } from '../systems/weather';
import { WHISTLE_EVENTS } from '../systems/whistle';
import { ZOMBIE_EVENTS } from '../systems/zombies';
import { CHRONICLE_TEMPLATES } from './index';

const ev = (type: string, actors: number[] = []): SimEvent => ({ id: 1, tick: 0, type, actors, cause: null });

describe('chronicle', () => {
  it('tiene plantilla para cada evento del clima, la granja, los almacenes, el procesado y los zombies', () => {
    for (const type of [
      ...Object.values(WEATHER_EVENTS),
      ...Object.values(FARM_EVENTS),
      ...Object.values(STORAGE_EVENTS),
      ...Object.values(PROCESS_EVENTS),
      ...Object.values(COMMERCE_EVENTS),
      ...Object.values(REST_EVENTS),
      ...Object.values(WHISTLE_EVENTS),
      ...Object.values(ZOMBIE_EVENTS),
    ]) {
      expect(CHRONICLE_TEMPLATES[type]).toBeDefined();
    }
  });

  it('apunta a claves de texto que existen en el idioma de referencia', () => {
    const es = CONTENT.text[CONTENT.i18n.defaultLocale] ?? {};
    const samples = [ev(WEATHER_EVENTS.season, [3]), ev(WEATHER_EVENTS.wind, [6]), ev(WEATHER_EVENTS.dawn, [1])];
    for (const type of Object.values(WEATHER_EVENTS)) samples.push(ev(type));
    for (const type of Object.values(FARM_EVENTS)) samples.push(ev(type, [5, 0, 3]));
    for (const reason of Object.values(WITHER)) samples.push(ev(FARM_EVENTS.withered, [5, 1, reason]));
    samples.push(ev(FARM_EVENTS.tilled, [5, 1]));
    for (const reason of Object.values(REJECT)) samples.push(ev(FARM_EVENTS.rejected, [reason, 5]));
    for (const type of Object.values(STORAGE_EVENTS)) samples.push(ev(type, [0, 2, 1, 0]));
    for (const reason of Object.values(STORAGE_REJECT)) samples.push(ev(STORAGE_EVENTS.rejected, [reason]));
    for (const type of Object.values(PROCESS_EVENTS)) samples.push(ev(type, [0, 0, 0, 2]));
    for (const reason of Object.values(PROCESS_REJECT)) samples.push(ev(PROCESS_EVENTS.rejected, [reason]));
    for (const type of [...Object.values(COMMERCE_EVENTS), ...Object.values(REST_EVENTS)])
      samples.push(ev(type, [0, 2, 6, 0]));
    for (const type of [...Object.values(WHISTLE_EVENTS), ...Object.values(ZOMBIE_EVENTS)]) samples.push(ev(type, [3]));
    for (const reason of Object.values(COMMERCE_REJECT)) samples.push(ev(COMMERCE_EVENTS.rejected, [reason]));
    for (const e of samples) {
      const line = CHRONICLE_TEMPLATES[e.type]?.(e, CONTENT);
      const key = line?.key ?? '';
      expect(es[key] ?? es[`${key}.other`], key).toBeDefined();
      for (const p of Object.values(line?.params ?? {})) {
        if (typeof p === 'object') expect(es[p.key]).toBeDefined();
      }
    }
  });
});
