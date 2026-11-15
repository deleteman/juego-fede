// Referencias cruzadas de objetos y almacenes: cultivo → objeto, un solo almacén carried y ground, posiciones dentro del mapa.
import type { Crop, Item, Store, TiledMap } from '../schemas/index.ts';
import type { Issue } from './load.ts';

export function checkStorage(
  crops: Readonly<Record<string, Crop>>,
  items: Readonly<Record<string, Item>>,
  stores: Readonly<Record<string, Store>>,
  map: TiledMap | null,
): Issue[] {
  const issues: Issue[] = [];
  for (const crop of Object.values(crops)) {
    if (!(crop.item in items)) {
      issues.push({ file: `data/crops/${crop.id}.json`, path: 'item', message: `no existe el objeto "${crop.item}"` });
    }
  }
  for (const role of ['carried', 'ground'] as const) {
    const n = Object.values(stores).filter((s) => s.role === role).length;
    if (n !== 1)
      issues.push({ file: 'data/stores/', path: '', message: `tiene que haber un almacén ${role} (hay ${n})` });
  }
  for (const store of Object.values(stores)) {
    if (store.role !== 'placed' || map === null) continue;
    const [x, y] = store.position;
    if (x >= map.width || y >= map.height) {
      issues.push({ file: `data/stores/${store.id}.json`, path: 'position', message: 'fuera del mapa' });
    }
  }
  return issues;
}
