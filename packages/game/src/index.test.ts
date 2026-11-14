import { describe, expect, it } from 'vitest';
import { GAME_NAME } from './index';

describe('@barbecho/game', () => {
  it('expone su API pública cuando se importa', () => {
    expect(GAME_NAME).toBe('Barbecho');
  });
});
