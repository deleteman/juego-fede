import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../core/events';
import { WEATHER_EVENTS } from '../systems/weather';
import { CHRONICLE_TEMPLATES } from './index';

const ev = (type: string, actors: number[] = []): SimEvent => ({ id: 1, tick: 0, type, actors, cause: null });

describe('chronicle', () => {
  it('tiene plantilla para cada evento del clima', () => {
    for (const type of Object.values(WEATHER_EVENTS)) expect(CHRONICLE_TEMPLATES[type]).toBeDefined();
  });

  it('apunta a claves de texto que existen en el idioma de referencia', () => {
    const es = CONTENT.text[CONTENT.i18n.defaultLocale] ?? {};
    const samples = [ev(WEATHER_EVENTS.season, [3]), ev(WEATHER_EVENTS.wind, [6]), ev(WEATHER_EVENTS.dawn, [1])];
    for (const type of Object.values(WEATHER_EVENTS)) samples.push(ev(type));
    for (const e of samples) {
      const line = CHRONICLE_TEMPLATES[e.type]?.(e);
      expect(es[line?.key ?? '']).toBeDefined();
      for (const p of Object.values(line?.params ?? {})) {
        if (typeof p === 'object') expect(es[p.key]).toBeDefined();
      }
    }
  });
});
