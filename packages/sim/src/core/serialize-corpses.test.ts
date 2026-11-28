import { describe, expect, it } from 'vitest';
import { emptyCorpses } from '../world/corpses';
import { NO_EVENT } from '../world/world';
import { corpsesBytes, readCorpses, writeCorpses } from './serialize-corpses';

describe('serialize-corpses', () => {
  it('ida y vuelta conserva las pilas y su última muerte, y nada más', () => {
    const c = emptyCorpses(8, 6);
    c.pile[3] = 2;
    c.event[3] = 41;
    c.pile[47] = 255;
    c.event[47] = 7;
    c.count = 2;
    const view = new DataView(new ArrayBuffer(corpsesBytes(c)));
    expect(writeCorpses(view, 0, c)).toBe(view.byteLength);
    const { corpses, next } = readCorpses(view, 0);
    expect(next).toBe(view.byteLength);
    expect([corpses.width, corpses.height, corpses.count]).toEqual([8, 6, 2]);
    expect([corpses.pile[3], corpses.event[3], corpses.pile[47], corpses.event[47]]).toEqual([2, 41, 255, 7]);
    expect(corpses.event[4]).toBe(NO_EVENT);
  });

  it('rechaza una pila fuera del mapa', () => {
    const c = emptyCorpses(2, 2);
    c.pile[1] = 1;
    c.count = 1;
    const view = new DataView(new ArrayBuffer(corpsesBytes(c)));
    writeCorpses(view, 0, c);
    view.setUint32(8, 99, true);
    expect(() => readCorpses(view, 0)).toThrow();
  });
});
