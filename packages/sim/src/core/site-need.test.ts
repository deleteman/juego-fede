import { describe, expect, it } from 'vitest';
import { TEST_CONTENT } from '../../tests/builders';
import { createFrame } from './snapshot';
import { siteNeed } from './site-need';

const HOUSE = TEST_CONTENT.sites['house'];
if (HOUSE === undefined) throw new Error('falta el solar house en content');
const [HX, HY] = HOUSE.origin;
const first = HOUSE.stages[0];
if (first === undefined) throw new Error('la casa no tiene etapas');

describe('siteNeed', () => {
  it('pide el material entero de la etapa al empezar y lo que falta tras cada entrega', () => {
    const f = createFrame(64, 64);
    expect(siteNeed(f, TEST_CONTENT, HX, HY)).toEqual({ item: HOUSE.item, need: first.wood });
    f.sites.progress[0] = 1;
    expect(siteNeed(f, TEST_CONTENT, HX, HY)?.need).toBe(first.wood - 1);
  });

  it('no pide nada mientras solo faltan golpes, con la casa en pie ni fuera del solar', () => {
    const f = createFrame(64, 64);
    f.sites.progress[0] = first.wood;
    expect(siteNeed(f, TEST_CONTENT, HX, HY)).toBeNull();
    f.sites.progress[0] = 0;
    f.sites.stage[0] = HOUSE.stages.length;
    expect(siteNeed(f, TEST_CONTENT, HX, HY)).toBeNull();
    expect(siteNeed(f, TEST_CONTENT, HX + HOUSE.size[0] + 3, HY)).toBeNull();
  });
});
