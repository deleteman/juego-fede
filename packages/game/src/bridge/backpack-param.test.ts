import { describe, expect, it } from 'vitest';
import { parseBackpack } from './backpack-param';

describe('backpack-param', () => {
  it('parte id:unidades separados por comas', () => {
    expect(parseBackpack('firewood:10, potato:3')).toEqual([
      ['firewood', 10],
      ['potato', 3],
    ]);
  });

  it('ignora las entradas mal formadas o sin unidades cuando las hay', () => {
    expect(parseBackpack('firewood,potato:x,:4,lime:0,oil:2.7')).toEqual([['oil', 2]]);
  });

  it('devuelve nada cuando no está el parámetro', () => {
    expect(parseBackpack(null)).toEqual([]);
  });
});
