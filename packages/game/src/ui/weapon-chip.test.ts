import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { weaponIcon } from './weapon-chip';

describe('weapon-chip', () => {
  it('cada arma del kit tiene un icono distinto en la hoja', () => {
    const icons = CONTENT.combat.kit.map(weaponIcon);
    for (const f of icons) expect(f).toBeGreaterThanOrEqual(0);
    expect(new Set(icons).size).toBe(icons.length);
  });
});
