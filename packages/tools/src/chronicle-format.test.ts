import { describe, expect, it } from 'vitest';
import type { SimEvent } from '@barbecho/sim';
import { CONTENT, createTranslator } from '@barbecho/content';
import { WEATHER_EVENTS } from '@barbecho/sim';
import { clock, createDescriber, formatChronicle, MAX_CHAIN } from './chronicle-format';

const ev = (id: number, cause: number | null, tick = 0): SimEvent => ({
  id,
  tick,
  type: `t${id}`,
  actors: [],
  cause,
});

describe('chronicle-format', () => {
  it('escribe día y hora cuando el tick cae a mitad de día', () => {
    expect(clock(150, 100)).toBe('d2 12:00');
  });

  it('encadena las causas cuando un evento viene de otro', () => {
    const lines = formatChronicle([ev(1, null), ev(2, 1), ev(3, 2)], 100);
    expect(lines[2]).toBe('d1 00:00 #3 t3 ← #2 t2 ← #1 t1');
  });

  it('marca la causa cuando quedó fuera del volcado', () => {
    expect(formatChronicle([ev(9, 4)], 100)[0]).toContain('#4 (fuera del volcado)');
  });

  it('corta la cadena cuando es más larga que MAX_CHAIN', () => {
    const chain = Array.from({ length: MAX_CHAIN + 3 }, (_, i) => ev(i + 1, i === 0 ? null : i));
    expect(formatChronicle(chain, 100).at(-1)?.endsWith('…')).toBe(true);
  });

  it('traduce el evento y su causa cuando tienen plantilla', () => {
    const season: SimEvent = { id: 1, tick: 0, type: WEATHER_EVENTS.season, actors: [3], cause: null };
    const rain: SimEvent = { id: 2, tick: 50, type: WEATHER_EVENTS.rainStart, actors: [], cause: 1 };
    const describe = createDescriber(createTranslator(CONTENT, 'es'), CONTENT);
    expect(formatChronicle([season, rain], 100, describe)[1]).toBe(
      'd1 12:00 #2 Empieza a llover. ← #1 Empieza el invierno.',
    );
  });
});
