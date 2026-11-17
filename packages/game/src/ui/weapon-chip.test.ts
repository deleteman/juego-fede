import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { HELD, weaponIcon } from './weapon-chip';

describe('weapon-chip', () => {
  it('empieza por las manos y sigue con el kit', () => {
    expect(HELD).toEqual(['hands', ...CONTENT.combat.kit]);
  });

  it('las manos y cada arma del kit tienen un icono distinto en la hoja', () => {
    const icons = HELD.map(weaponIcon);
    for (const f of icons) expect(f).toBeGreaterThanOrEqual(0);
    expect(new Set(icons).size).toBe(icons.length);
  });
});
