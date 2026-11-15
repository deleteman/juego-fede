import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
    if (result.ok) expect(Object.keys(result.bundle.crops).sort()).toEqual(['potato', 'sunflower', 'tomato', 'wheat']);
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
    writeFileSync(join(dir, 'data/text/es/crops.json'), JSON.stringify({ 'crop.wheat.name': 'Trigo' }));
    const result = loadContent(dir);
    expect(!result.ok && result.issues.some((i) => i.path === 'nameKey')).toBe(true);
  });

  it('agrupa los textos por idioma cuando data/ es válido', () => {
    const result = loadContent(root);
    expect(result.ok && result.bundle.text['es']?.['crop.wheat.name']).toBe('trigo');
  });

  it('falla cuando a un idioma le falta una clave o le sobra otra', () => {
    const dir = copy();
    writeFileSync(join(dir, 'data/config/i18n.json'), JSON.stringify({ defaultLocale: 'es', locales: ['es', 'en'] }));
    mkdirSync(join(dir, 'data/text/en'));
    writeFileSync(
      join(dir, 'data/text/en/crops.json'),
      JSON.stringify({ 'crop.wheat.name': 'Wheat', 'crop.x.y': 'X' }),
    );
    const result = loadContent(dir);
    const issues = result.ok ? [] : result.issues;
    expect(issues).toContainEqual(
      expect.objectContaining({ path: 'crop.sunflower.name', message: 'falta la traducción' }),
    );
    expect(issues).toContainEqual(expect.objectContaining({ path: 'crop.x.y' }));
  });

  it('falla cuando falta el clima de una estación', () => {
    const dir = copy();
    rmSync(join(dir, 'data/weather/summer.json'));
    const result = loadContent(dir);
    expect(!result.ok && result.issues.some((i) => i.file === 'data/weather/summer.json')).toBe(true);
  });

  it('falla cuando un cultivo apunta a un objeto que no existe', () => {
    const dir = copy();
    rmSync(join(dir, 'data/items/tomato.json'));
    const result = loadContent(dir);
    expect(!result.ok && result.issues.some((i) => i.file === 'data/crops/tomato.json' && i.path === 'item')).toBe(
      true,
    );
  });

  it('falla cuando no hay exactamente un almacén carried', () => {
    const dir = copy();
    rmSync(join(dir, 'data/stores/backpack.json'));
    const result = loadContent(dir);
    expect(!result.ok && result.issues.some((i) => i.message.includes('carried'))).toBe(true);
  });

  it('falla cuando una receta no sube el valor', () => {
    const dir = copy();
    const file = join(dir, 'data/items/oil.json');
    const oil = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    writeFileSync(file, JSON.stringify({ ...oil, baseValue: 3 }));
    const result = loadContent(dir);
    const issues = result.ok ? [] : result.issues;
    expect(issues.filter((i) => i.file === 'data/recipes/press-oil.json' && i.path === 'output')).toHaveLength(2);
  });

  it('falla cuando una receta apunta a una estación que no existe', () => {
    const dir = copy();
    rmSync(join(dir, 'data/stations/kitchen.json'));
    const result = loadContent(dir);
    expect(
      !result.ok && result.issues.some((i) => i.file === 'data/recipes/bake-bread.json' && i.path === 'station'),
    ).toBe(true);
  });

  it('falla cuando el JSON no se puede parsear', () => {
    const dir = copy();
    writeFileSync(join(dir, 'data/config/world.json'), '{ "playerSpeed": ');
    const result = loadContent(dir);
    expect(!result.ok && result.issues[0]?.message.startsWith('JSON inválido')).toBe(true);
  });
});
