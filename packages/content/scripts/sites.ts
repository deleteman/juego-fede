// Solares (ADR 0004): la huella cabe en el mapa y sobre tiles libres; muros, puerta y chimenea caen dentro.
import type { Item, Site, Terrain, TiledMap } from '../schemas/index.ts';
import type { Issue } from './load.ts';

type XY = readonly [number, number];

export function checkSites(
  sites: Readonly<Record<string, Site>>,
  items: Readonly<Record<string, Item>>,
  map: TiledMap | null,
  terrain: Terrain | null,
): Issue[] {
  const issues: Issue[] = [];
  for (const s of Object.values(sites)) {
    const file = `data/sites/${s.id}.json`;
    const [ox, oy] = s.origin;
    const [w, h] = s.size;
    const inside = ([x, y]: XY): boolean => x >= ox && y >= oy && x < ox + w && y < oy + h;
    if (!(s.item in items)) issues.push({ file, path: 'item', message: `no existe el objeto "${s.item}"` });
    if (map !== null && (ox + w > map.width || oy + h > map.height)) {
      issues.push({ file, path: 'origin', message: 'la huella se sale del mapa' });
    }
    s.walls.forEach((t, k) => {
      if (!inside(t)) issues.push({ file, path: `walls.${k}`, message: 'fuera de la huella' });
    });
    if (!inside(s.door)) issues.push({ file, path: 'door', message: 'fuera de la huella' });
    if (s.walls.some(([x, y]) => x === s.door[0] && y === s.door[1])) {
      issues.push({ file, path: 'door', message: 'la puerta no puede ser muro' });
    }
    const [ix, iy, iw, ih] = s.interior;
    const inRoom = ([x, y]: XY): boolean => x >= ix && y >= iy && x < ix + iw && y < iy + ih;
    if (!inside([ix, iy]) || !inside([ix + iw - 1, iy + ih - 1])) {
      issues.push({ file, path: 'interior', message: 'fuera de la huella' });
    }
    if (s.walls.some(inRoom)) issues.push({ file, path: 'interior', message: 'el interior no puede tener muros' });
    if (!inRoom(s.bed)) issues.push({ file, path: 'bed', message: 'fuera del interior' });
    if (!inside(s.chimney)) issues.push({ file, path: 'chimney', message: 'fuera de la huella' });
    if (!inside(s.window) || inRoom(s.window)) {
      issues.push({ file, path: 'window', message: 'tiene que caer fuera, dentro de la huella' });
    }
    if (s.walls.some(([x, y]) => x === s.window[0] && y === s.window[1])) {
      issues.push({ file, path: 'window', message: 'la luz no puede caer en un muro' });
    }
    if (terrain === null) continue;
    for (let y = oy; y < Math.min(oy + h, terrain.height); y++) {
      for (let x = ox; x < Math.min(ox + w, terrain.width); x++) {
        const i = y * terrain.width + x;
        if (terrain.blocked[i] === 1 || terrain.covered[i] === 1) {
          issues.push({ file, path: 'origin', message: `la huella pisa una estructura del mapa en (${x},${y})` });
        }
      }
    }
  }
  return issues;
}
