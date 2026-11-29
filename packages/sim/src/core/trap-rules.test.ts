import { CONTENT, type Component } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { canRearm, canTest, inTrapReach, tripwireTileCount, wirePorts } from './trap-rules';

const c = (id: string): Component => CONTENT.components[id] as Component;

describe('trap-rules', () => {
  it('mide el alcance desde el centro de la casilla', () => {
    expect(inTrapReach(0.5, 0.5, 2, 0, 2)).toBe(true);
    expect(inTrapReach(0.5, 0.5, 3, 0, 2)).toBe(false);
  });

  it('cuenta las casillas del cable trampa con sus dos estacas', () => {
    expect(tripwireTileCount(2, 2, 2, 2)).toBe(1);
    expect(tripwireTileCount(1, 1, 5, 3)).toBe(5);
  });

  it('da corriente solo desde una batería y señal solo desde el resto', () => {
    expect(wirePorts(c('battery'), c('spotlight'))).toEqual(['power']);
    expect(wirePorts(c('battery'), c('pit'))).toEqual([]);
    expect(wirePorts(c('photocell'), c('spotlight'))).toEqual(['in']);
    expect(wirePorts(c('tripwire'), c('logic-and'))).toEqual(['a', 'b']);
  });

  it('prueba solo los sensores y rearma solo las piezas de cuerda', () => {
    expect(['pressure-plate', 'tripwire', 'photocell'].every(canTest)).toBe(true);
    expect(canTest('pit') || canTest('timer')).toBe(false);
    expect(['pressure-plate', 'tripwire', 'pit', 'blade'].every(canRearm)).toBe(true);
    expect(canRearm('photocell') || canRearm('spotlight')).toBe(false);
  });
});
