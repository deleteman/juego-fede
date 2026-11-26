import { describe, expect, it } from 'vitest';
import { emptySites } from '../world/sites';
import { NO_EVENT } from '../world/world';
import { readSites, sitesBytes, writeSites } from './serialize-sites';

function sample(): ReturnType<typeof emptySites> {
  const s = emptySites(3);
  s.stage.set([3, 1, 0]);
  s.progress.set([0, 4, 2]);
  s.hearth[0] = 1234;
  s.hearthUntil[0] = 98765;
  return s;
}

describe('serialize-sites', () => {
  it('hace la ida y vuelta con el hogar encendido de cada solar', () => {
    const s = sample();
    const view = new DataView(new ArrayBuffer(sitesBytes(s)));
    expect(writeSites(view, 0, s)).toBe(view.byteLength);
    const { sites, next } = readSites(view, 0, 22);
    expect(next).toBe(view.byteLength);
    expect([...sites.stage]).toEqual([3, 1, 0]);
    expect([...sites.progress]).toEqual([0, 4, 2]);
    expect([...sites.hearth]).toEqual([1234, NO_EVENT, NO_EVENT]);
    expect([...sites.hearthUntil]).toEqual([98765, 0, 0]);
  });

  it('migra un bloque v21 sin hogar: todos apagados y los mismos bytes leídos', () => {
    const view = new DataView(new ArrayBuffer(2 + 3 * 2));
    view.setUint16(0, 3, true);
    [3, 0, 1, 4, 0, 2].forEach((b, i) => view.setUint8(2 + i, b));
    const { sites, next } = readSites(view, 0, 21);
    expect(next).toBe(view.byteLength);
    expect([...sites.stage]).toEqual([3, 1, 0]);
    expect([...sites.progress]).toEqual([0, 4, 2]);
    expect([...sites.hearth]).toEqual([NO_EVENT, NO_EVENT, NO_EVENT]);
  });
});
