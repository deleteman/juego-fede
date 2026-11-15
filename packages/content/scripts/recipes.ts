// Referencias de recetas y estaciones, y la regla de diseño: procesar siempre sube el valor.
import type { Item, Recipe, Station, TiledMap } from '../schemas/index.ts';
import type { Issue } from './load.ts';

export function checkRecipes(
  recipes: Readonly<Record<string, Recipe>>,
  stations: Readonly<Record<string, Station>>,
  items: Readonly<Record<string, Item>>,
  map: TiledMap | null,
): Issue[] {
  const issues: Issue[] = [];
  for (const station of Object.values(stations)) {
    const [x, y] = station.position;
    if (map !== null && (x >= map.width || y >= map.height)) {
      issues.push({ file: `data/stations/${station.id}.json`, path: 'position', message: 'fuera del mapa' });
    }
  }
  for (const recipe of Object.values(recipes)) {
    const file = `data/recipes/${recipe.id}.json`;
    if (!(recipe.station in stations)) {
      issues.push({ file, path: 'station', message: `no existe la estación "${recipe.station}"` });
    }
    const out = items[recipe.output.item];
    if (out === undefined)
      issues.push({ file, path: 'output.item', message: `no existe el objeto "${recipe.output.item}"` });
    let inputsValue = 0;
    let maxUnit = 0;
    let known = out !== undefined;
    for (const [i, input] of recipe.inputs.entries()) {
      const item = items[input.item];
      if (item === undefined) {
        issues.push({ file, path: `inputs.${i}.item`, message: `no existe el objeto "${input.item}"` });
        known = false;
        continue;
      }
      inputsValue += item.baseValue * input.qty;
      maxUnit = Math.max(maxUnit, item.baseValue);
    }
    if (!known || out === undefined) continue;
    if (out.baseValue <= maxUnit) {
      issues.push({ file, path: 'output', message: `el valor por unidad no sube (${maxUnit} → ${out.baseValue})` });
    }
    if (out.baseValue * recipe.output.qty <= inputsValue) {
      const total = out.baseValue * recipe.output.qty;
      issues.push({ file, path: 'output', message: `la salida vale ${total} y las entradas ${inputsValue}` });
    }
  }
  return issues;
}
