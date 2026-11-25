import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { structureSchema } from './structure.ts';

const example: unknown = JSON.parse(
  readFileSync(new URL('../data/structures/tree-green.json', import.meta.url), 'utf8'),
);

describe('structure', () => {
  it('valida el ejemplo cuando el JSON es el de data/structures/tree-green.json', () => {
    expect(structureSchema.safeParse(example).success).toBe(true);
  });

  it('valida una casa de 3×3 con tejado de dos filas y una celda vacía', () => {
    const house = {
      id: 'house',
      kind: 'building',
      tiles: [
        [-1, 52, -1],
        [64, 65, 66],
        [84, 85, 86],
      ],
      over: 2,
    };
    expect(structureSchema.safeParse(house).success).toBe(true);
  });

  it('falla en tiles cuando las filas miden distinto', () => {
    const result = structureSchema.safeParse({ ...(example as object), tiles: [[4, 5], [16]] });
    expect(result.error?.issues[0]?.path).toEqual(['tiles']);
  });

  it('falla en trunk cuando no es un booleano', () => {
    const result = structureSchema.safeParse({ ...(example as object), trunk: 1 });
    expect(result.error?.issues[0]?.path).toEqual(['trunk']);
  });

  it('falla en trunkBox cuando un tronco no trae su huella', () => {
    const noBox = { ...(example as object), trunkBox: undefined };
    expect(structureSchema.safeParse(noBox).error?.issues[0]?.path).toEqual(['trunkBox']);
  });

  it('falla en over cuando no deja ninguna fila de base', () => {
    const result = structureSchema.safeParse({ ...(example as object), over: 2 });
    expect(result.error?.issues[0]?.path).toEqual(['over']);
  });

  it('falla en fell cuando un árbol no dice cómo se tala o una casa sí lo dice', () => {
    const bare = { ...(example as Record<string, unknown>) };
    delete bare['fell'];
    expect(structureSchema.safeParse(bare).error?.issues[0]?.path).toEqual(['fell']);
    const house = { ...(example as object), kind: 'building' };
    expect(structureSchema.safeParse(house).error?.issues[0]?.path).toEqual(['fell']);
  });

  it('falla en fell.hits cuando no es un entero positivo', () => {
    const result = structureSchema.safeParse({ ...(example as object), fell: { hits: 0, item: 'firewood', qty: 1 } });
    expect(result.error?.issues[0]?.path).toEqual(['fell', 'hits']);
  });

  it('falla en kind cuando no es un tipo conocido', () => {
    const result = structureSchema.safeParse({ ...(example as object), kind: 'rock' });
    expect(result.error?.issues[0]?.path).toEqual(['kind']);
  });
});
