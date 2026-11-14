import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { loadContent } from './load.ts';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const temps: string[] = [];

/** Copia de data/ en un directorio temporal para romperla sin tocar la real. */
function copy(): string {
  const dir = mkdtempSync(join(tmpdir(), 'barbecho-content-'));
  temps.push(dir);
  cpSync(join(root, 'data'), join(dir, 'data'), { recursive: true });
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('load', () => {
  it('compila el bundle cuando data/ es válido', () => {
    const result = loadContent(root);
    expect(result.ok).toBe(true);
    if (result.ok) expect(Object.keys(result.bundle.crops).sort()).toEqual(['sunflower', 'wheat']);
  });

  it('señala archivo y campo cuando un JSON está mal tipado', () => {
    const dir = copy();
    writeFileSync(join(dir, 'data/crops/wheat.json'), JSON.stringify({ id: 'wheat', growthDays: 'x' }));
    const result = loadContent(dir);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.issues).toContainEqual(
        expect.objectContaining({ file: 'data/crops/wheat.json', path: 'growthDays' }),
      );
  });

  it('falla cuando el id no coincide con el archivo', () => {
    const dir = copy();
    cpSync(join(dir, 'data/crops/wheat.json'), join(dir, 'data/crops/barley.json'));
    const result = loadContent(dir);
    expect(!result.ok && result.issues.some((i) => i.file === 'data/crops/barley.json' && i.path === 'id')).toBe(true);
  });

  it('falla cuando un cultivo apunta a un texto que no existe', () => {
    const dir = copy();
    writeFileSync(join(dir, 'data/text/crops.json'), JSON.stringify({ 'crop.wheat.name': 'Trigo' }));
    const result = loadContent(dir);
    expect(!result.ok && result.issues.some((i) => i.path === 'nameKey')).toBe(true);
  });

  it('falla cuando el JSON no se puede parsear', () => {
    const dir = copy();
    writeFileSync(join(dir, 'data/config/world.json'), '{ "playerSpeed": ');
    const result = loadContent(dir);
    expect(!result.ok && result.issues[0]?.message.startsWith('JSON inválido')).toBe(true);
  });
});
