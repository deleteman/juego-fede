import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { COMBAT_TEXTURES } from './combat-fx';

describe('texturas de combate', () => {
  it('cada arma cuerpo a cuerpo tiene arco y cada textura existe en el pack', () => {
    for (const id of CONTENT.combat.kit) {
      const melee = CONTENT.weapons[id]?.delivery === 'melee';
      expect(id in CONTENT.render.weaponArcs).toBe(melee);
    }
    const pack = Object.keys(import.meta.glob('../../../public/assets/kenney-particles/*.png'));
    for (const name of COMBAT_TEXTURES)
      expect(pack, name).toContain(`../../../public/assets/kenney-particles/${name}.png`);
  });
});
