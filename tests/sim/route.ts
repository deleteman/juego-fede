// Ruta del jugador scripteado alrededor de lo sólido (2.7e2d): muñones y muebles de los solares, sus muros y los
// troncos en pie. Un campo de flujo por casilla destino (BFS a 4 vecinos desde ella), memoizado por destino y por lo
// que choca ahora; así el guion sigue sin estado propio: cada paso sale de (mundo, destino).
import type { SimContent, World } from '../../packages/sim/src/index';

const UNREACHED = 0xffff;

type Flow = { key: string; dist: Uint16Array };

/** Casillas que chocan con el jugador ahora: lo mismo que `TreeLayers.solid` de la sim, leído desde content. */
function solidGrid(world: Readonly<World>, content: SimContent): Uint8Array {
  const { width, height, tree } = content.terrain;
  const solid = new Uint8Array(width * height);
  for (let i = 0; i < solid.length; i++) {
    const s = content.structures[content.treeOrder[(tree[i] ?? 0) - 1] ?? ''];
    if (s?.trunk === true && (world.trees.chopped[i] ?? 0) < (s.fell?.hits ?? 0)) solid[i] = 1;
  }
  content.siteOrder.forEach((id, k) => {
    const d = content.sites[id];
    if (d === undefined) return;
    const stage = world.sites.stage[k] ?? 0;
    for (const [x, y] of d.solids[Math.min(stage, d.solids.length - 1)] ?? []) solid[y * width + x] = 1;
    const wallsAt = d.stages.findIndex((st) => st.id === d.wallsAfter);
    if (stage > wallsAt) for (const [x, y] of d.walls) solid[y * width + x] = 1;
  });
  return solid;
}

/** Clave de lo que choca: cambia al talar un árbol o al terminar una etapa. */
function solidKey(world: Readonly<World>): string {
  let chopped = 0;
  for (const c of world.trees.chopped) chopped += c;
  return `${world.sites.stage.join(',')}|${chopped}`;
}

/** Distancia en pasos de cada casilla a `goal` (la propia meta puede ser sólida: se llega a su lado). */
function flowTo(solid: Uint8Array, width: number, goal: number): Uint16Array {
  const dist = new Uint16Array(solid.length).fill(UNREACHED);
  const queue = new Int32Array(solid.length);
  let head = 0;
  let tail = 0;
  dist[goal] = 0;
  queue[tail++] = goal;
  while (head < tail) {
    const i = queue[head++] ?? 0;
    const x = i % width;
    const next = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
    for (const j of next) {
      if (j < 0 || j >= solid.length || solid[j] === 1 || dist[j] !== UNREACHED) continue;
      dist[j] = (dist[i] ?? 0) + 1;
      queue[tail++] = j;
    }
  }
  return dist;
}

/**
 * Siguiente punto hacia (tx, ty) rodeando lo sólido: el centro de la casilla vecina más cerca de la meta, o la
 * propia meta si ya está en su casilla o al lado (o si no hay ruta: sigue en línea recta como antes).
 */
export function router(content: SimContent): (world: Readonly<World>, tx: number, ty: number) => [number, number] {
  const { width, height } = content.terrain;
  const flows = new Map<number, Flow>();
  let grid: { key: string; solid: Uint8Array } | undefined;
  return (world, tx, ty) => {
    const gx = Math.min(width - 1, Math.max(0, Math.floor(tx)));
    const gy = Math.min(height - 1, Math.max(0, Math.floor(ty)));
    const goal = gy * width + gx;
    const px = Math.floor(world.player.x);
    const py = Math.floor(world.player.y);
    if (px < 0 || py < 0 || px >= width || py >= height) return [tx, ty];
    const here = py * width + px;
    const key = solidKey(world);
    if (grid?.key !== key) grid = { key, solid: solidGrid(world, content) };
    let flow = flows.get(goal);
    if (flow?.key !== key) {
      flow = { key, dist: flowTo(grid.solid, width, goal) };
      flows.set(goal, flow);
    }
    const d = flow.dist[here] ?? UNREACHED;
    if (d <= 1 || d === UNREACHED) return [tx, ty];
    let best = here;
    const near = [px > 0 ? here - 1 : -1, px < width - 1 ? here + 1 : -1, here - width, here + width];
    for (const j of near)
      if (j >= 0 && j < flow.dist.length && (flow.dist[j] ?? UNREACHED) < (flow.dist[best] ?? 0)) best = j;
    return [(best % width) + 0.5, Math.floor(best / width) + 0.5];
  };
}
