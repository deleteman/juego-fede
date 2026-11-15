import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../core/events';
import { FARM_EVENTS, WITHER } from '../systems/farm';
import { REJECT } from '../systems/farm-commands';
import { WEATHER_EVENTS } from '../systems/weather';
import { CHRONICLE_TEMPLATES } from './index';

const ev = (type: string, actors: number[] = []): SimEvent => ({ id: 1, tick: 0, type, actors, cause: null });

describe('chronicle', () => {
  it('tiene plantilla para cada evento del clima y de la granja', () => {
    for (const type of [...Object.values(WEATHER_EVENTS), ...Object.values(FARM_EVENTS)]) {
      expect(CHRONICLE_TEMPLATES[type]).toBeDefined();
    }
  });

  it('apunta a claves de texto que existen en el idioma de referencia', () => {
    const es = CONTENT.text[CONTENT.i18n.defaultLocale] ?? {};
    const samples = [ev(WEATHER_EVENTS.season, [3]), ev(WEATHER_EVENTS.wind, [6]), ev(WEATHER_EVENTS.dawn, [1])];
    for (const type of Object.values(WEATHER_EVENTS)) samples.push(ev(type));
    for (const type of Object.values(FARM_EVENTS)) samples.push(ev(type, [5, 0, 3]));
    samples.push(ev(FARM_EVENTS.withered, [5, 1, WITHER.season]));
    for (const reason of Object.values(REJECT)) samples.push(ev(FARM_EVENTS.rejected, [reason, 5]));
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
