import { describe, expect, it } from 'vitest';
import { targetTile, updateFacing } from './facing';

describe('facing', () => {
  it('mira en el eje dominante cuando el stick va casi recto', () => {
    expect(updateFacing({ x: 0.9, y: 0.2 }, { x: 0, y: 1 })).toEqual({ x: 1, y: 0 });
  });

  it('mira en diagonal cuando el stick va a 45°', () => {
    expect(updateFacing({ x: -0.6, y: -0.6 }, { x: 0, y: 1 })).toEqual({ x: -1, y: -1 });
  });

  it('conserva la dirección cuando el stick se suelta', () => {
    expect(updateFacing({ x: 0.1, y: 0 }, { x: 0, y: -1 })).toEqual({ x: 0, y: -1 });
  });

  it('apunta al tile vecino del jugador en la dirección a la que mira', () => {
    expect(targetTile(4.4, 7.6, { x: 1, y: -1 }, { x: 0, y: 0 })).toEqual({ x: 5, y: 7 });
  });
});
