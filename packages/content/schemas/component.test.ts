import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { componentSchema, trapsSchema } from './component.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const timer = read('../data/components/timer.json');
const plate = read('../data/components/pressure-plate.json');
const blade = read('../data/components/blade.json');
const traps = read('../data/config/traps.json');

describe('component', () => {
  it('valida el ejemplo cuando el JSON es el de data/components/timer.json', () => {
    expect(componentSchema.safeParse(timer).success).toBe(true);
  });

  it('valida un mecánico cuando el JSON es el de data/components/pressure-plate.json', () => {
    expect(componentSchema.safeParse(plate).success).toBe(true);
  });

  it('falla en delay cuando no es entero', () => {
    expect(componentSchema.safeParse({ ...(timer as object), delay: 2.5 }).error?.issues[0]?.path).toEqual(['delay']);
  });

  it('falla en reachTiles cuando la cuchilla no lo trae', () => {
    const noReach: Record<string, unknown> = { ...(blade as object) };
    delete noReach['reachTiles'];
    expect(componentSchema.safeParse(noReach).error?.issues[0]?.path).toEqual(['reachTiles']);
  });

  it('valida el foco cuando el JSON es el de data/components/spotlight.json', () => {
    expect(componentSchema.safeParse(read('../data/components/spotlight.json')).success).toBe(true);
  });

  it('falla en cost cuando viene vacío', () => {
    expect(componentSchema.safeParse({ ...(plate as object), cost: [] }).error?.issues[0]?.path).toEqual(['cost']);
  });

  it('falla en level cuando el foco alumbra más que 1', () => {
    const spot = read('../data/components/spotlight.json') as object;
    expect(componentSchema.safeParse({ ...spot, level: 2 }).error?.issues[0]?.path).toEqual(['level']);
  });

  it('falla cuando un mecánico trae gasto de batería', () => {
    expect(componentSchema.safeParse({ ...(plate as object), draw: 1 }).success).toBe(false);
  });
});

describe('traps', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/traps.json', () => {
    expect(trapsSchema.safeParse(traps).success).toBe(true);
  });

  it('falla en capacity cuando es 0', () => {
    expect(trapsSchema.safeParse({ ...(traps as object), capacity: 0 }).error?.issues[0]?.path).toEqual(['capacity']);
  });
});
