import { describe, expect, it } from 'vitest';
import { updateFacing } from './facing';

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
});
