// Estructuras de varios tiles: índices dentro del tileset del mapa y capas del mapa coherentes con ellas.
import { isTileLayer, type RenderConfig, type Structure, type TiledMap } from '../schemas/index.ts';
import type { Issue } from './load.ts';

const FILE = 'data/maps/farm.json';

export function checkStructures(
  structures: Readonly<Record<string, Structure>>,
  render: RenderConfig | null,
  map: TiledMap | null,
): Issue[] {
  const issues: Issue[] = [];
  const pack = render === null ? undefined : render.packs[render.mapTileset];
  const count = pack === undefined ? Infinity : pack.cols * pack.rows;
  const base = new Set<number>();
  const over = new Set<number>();
  for (const s of Object.values(structures)) {
    s.tiles.forEach((row, y) =>
      row.forEach((t, x) => {
        if (t < 0) return;
        if (t >= count) {
          issues.push({
            file: `data/structures/${s.id}.json`,
            path: `tiles.${y}.${x}`,
            message: `tile ${t} fuera del tileset`,
          });
        }
        (y < s.over ? over : base).add(t);
      }),
    );
  }
  if (map === null) return issues;
  // Lo que hay en objects tiene que ser base de alguna estructura y lo de occlusion, su parte alta.
  const firstgid = map.tilesets[0]?.firstgid ?? 1;
  const layers = map.layers.filter(isTileLayer);
  for (const [name, allowed] of [
    ['objects', base],
    ['occlusion', over],
  ] as const) {
    const unknown = new Set<number>();
    for (const gid of layers.find((l) => l.name === name)?.data ?? []) {
      if (gid !== 0 && !allowed.has(gid - firstgid)) unknown.add(gid - firstgid);
    }
    if (unknown.size > 0) {
      issues.push({
        file: FILE,
        path: name,
        message: `tiles sin estructura en data/structures: ${[...unknown].join(', ')}`,
      });
    }
  }
  return issues;
}
