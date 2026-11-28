// Lo derivado del grafo de componentes (ADR 0005): orden topológico, entradas por nodo, qué casillas vigila cada
// sensor y las tablas de content por tipo. No se guarda; se rehace solo cuando cambia el grafo (`markTrapsDirty`).
import { COMPONENT_BEHAVIORS } from '@barbecho/content';
import type { Traps, TrapsContent } from './traps';

/** Código de comportamiento: índice en COMPONENT_BEHAVIORS. */
export const BEHAVIOR = Object.fromEntries(COMPONENT_BEHAVIORS.map((b, i) => [b, i])) as Readonly<
  Record<(typeof COMPONENT_BEHAVIORS)[number], number>
>;

/** Casillas que cruza un cable trampa tendido de (x, y) a (x2, y2), en `out` como índices de tile; devuelve cuántas. */
export function tripwireTiles(x: number, y: number, x2: number, y2: number, width: number, out: Int32Array): number {
  const steps = Math.max(Math.abs(x2 - x), Math.abs(y2 - y));
  let n = 0;
  for (let s = 0; s <= steps && n < out.length; s++) {
    const tx = steps === 0 ? x : Math.round(x + ((x2 - x) * s) / steps);
    const ty = steps === 0 ? y : Math.round(y + ((y2 - y) * s) / steps);
    out[n++] = ty * width + tx;
  }
  return n;
}

/** Tablas derivadas del grafo y de content. */
export type TrapScratch = {
  dirty: number;
  content: TrapsContent | null;
  /** Por tipo (índice en componentOrder): comportamiento y números de content. */
  behavior: Uint8Array;
  draw: Int32Array;
  delay: Int32Array;
  period: Int32Array;
  darkBelow: Float64Array;
  /** Actuadores: ruido (foso, cuchilla), alcance y empuje (cuchilla), volumen y cadencia (altavoz), radio (aspersor). */
  noise: Float64Array;
  reach: Float64Array;
  pushTiles: Float64Array;
  loudness: Float64Array;
  everyTicks: Int32Array;
  radius: Int32Array;
  /** Foso: cadáveres que le caben. */
  capacity: Int32Array;
  /** Foco: luz, radio que alumbra y distancia a la que lo ve un zombie (al cuadrado). */
  level: Float64Array;
  lightRadius: Float64Array;
  sight2: Float64Array;
  /** Orden topológico de las filas. */
  order: Int16Array;
  /** Cables que entran en cada fila: inWire[inStart[n] .. inStart[n + 1]), en orden de cable. */
  inStart: Int32Array;
  inWire: Int32Array;
  /** Puertos con algún cable (bit = puerto). */
  wired: Uint8Array;
  /** Por casilla: fila + 1 del componente que la ocupa (placa, extremos y tramo del cable trampa), o 0. */
  tileNode: Int16Array;
  /** Por fila: quién pisa su casilla este tick (WHO_*). */
  who: Uint8Array;
  /** Trabajo para tripwireTiles. */
  tiles: Int32Array;
};

const scratches = new WeakMap<Traps, TrapScratch>();

export function markTrapsDirty(t: Traps): void {
  const s = scratches.get(t);
  if (s !== undefined) s.dirty = 1;
}

export function trapScratch(t: Traps, content: TrapsContent): TrapScratch {
  let s = scratches.get(t);
  if (s === undefined || s.order.length !== t.capacity || s.content !== content) {
    s = newScratch(t, content);
    scratches.set(t, s);
  }
  if (s.dirty === 1) rebuild(t, s, content);
  return s;
}

function newScratch(t: Traps, content: TrapsContent): TrapScratch {
  const kinds = content.componentOrder.length;
  const s: TrapScratch = {
    dirty: 1,
    content,
    behavior: new Uint8Array(kinds),
    draw: new Int32Array(kinds),
    delay: new Int32Array(kinds),
    period: new Int32Array(kinds),
    darkBelow: new Float64Array(kinds),
    noise: new Float64Array(kinds),
    reach: new Float64Array(kinds),
    pushTiles: new Float64Array(kinds),
    loudness: new Float64Array(kinds),
    everyTicks: new Int32Array(kinds),
    radius: new Int32Array(kinds),
    capacity: new Int32Array(kinds),
    level: new Float64Array(kinds),
    lightRadius: new Float64Array(kinds),
    sight2: new Float64Array(kinds),
    order: new Int16Array(t.capacity),
    inStart: new Int32Array(t.capacity + 1),
    inWire: new Int32Array(t.wireCapacity),
    wired: new Uint8Array(t.capacity),
    tileNode: new Int16Array(content.terrain.width * content.terrain.height),
    who: new Uint8Array(t.capacity),
    tiles: new Int32Array(content.traps.tripwireLength + 1),
  };
  content.componentOrder.forEach((id, k) => {
    const c = content.components[id];
    if (c === undefined) return;
    s.behavior[k] = BEHAVIOR[c.behavior];
    if ('draw' in c) s.draw[k] = c.draw;
    if (c.behavior === 'timer') {
      s.delay[k] = c.delay;
      s.period[k] = c.period;
    }
    if (c.behavior === 'photocell') s.darkBelow[k] = c.darkBelow;
    if (c.behavior === 'pit' || c.behavior === 'blade') s.noise[k] = c.noise;
    if (c.behavior === 'pit') s.capacity[k] = c.capacity;
    if (c.behavior === 'blade') {
      s.reach[k] = c.reachTiles;
      s.pushTiles[k] = c.pushTiles;
    }
    if (c.behavior === 'speaker') {
      s.loudness[k] = c.loudness;
      s.everyTicks[k] = c.everyTicks;
    }
    if (c.behavior === 'lime-sprayer') s.radius[k] = c.radius;
    if (c.behavior === 'spotlight') {
      s.level[k] = c.level;
      s.lightRadius[k] = c.radius;
      s.sight2[k] = c.sightTiles * c.sightTiles;
    }
  });
  return s;
}

/** Orden de Kahn (FIFO desde las filas sin entradas, en orden de fila), entradas por nodo y casillas vigiladas. */
function rebuild(t: Traps, s: TrapScratch, content: TrapsContent): void {
  const n = t.count;
  s.inStart.fill(0);
  s.wired.fill(0);
  for (let w = 0; w < t.wireCount; w++) {
    const to = t.wireTo[w] ?? 0;
    s.inStart[to + 1] = (s.inStart[to + 1] ?? 0) + 1;
    s.wired[to] = (s.wired[to] ?? 0) | (1 << (t.wirePort[w] ?? 0));
  }
  for (let i = 0; i < n; i++) s.inStart[i + 1] = (s.inStart[i + 1] ?? 0) + (s.inStart[i] ?? 0);
  const fill = new Int32Array(n);
  for (let w = 0; w < t.wireCount; w++) {
    const to = t.wireTo[w] ?? 0;
    s.inWire[(s.inStart[to] ?? 0) + (fill[to] ?? 0)] = w;
    fill[to] = (fill[to] ?? 0) + 1;
  }
  // Kahn: grado de entrada por fila; los cables ya se validaron sin ciclos.
  const indeg = fill;
  let head = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) if (indeg[i] === 0) s.order[tail++] = i;
  while (head < tail) {
    const u = s.order[head++] ?? 0;
    for (let w = 0; w < t.wireCount; w++) {
      if (t.wireFrom[w] !== u) continue;
      const v = t.wireTo[w] ?? 0;
      indeg[v] = (indeg[v] ?? 0) - 1;
      if (indeg[v] === 0) s.order[tail++] = v;
    }
  }
  if (tail !== n) throw new Error('grafo de componentes con un ciclo');
  s.tileNode.fill(0);
  const width = content.terrain.width;
  for (let i = 0; i < n; i++) {
    const count = tripwireTiles(t.x[i] ?? 0, t.y[i] ?? 0, t.x2[i] ?? 0, t.y2[i] ?? 0, width, s.tiles);
    for (let k = 0; k < count; k++) s.tileNode[s.tiles[k] ?? 0] = i + 1;
  }
  s.dirty = 0;
}

/** ¿Llega la señal de la fila `from` a la fila `to` siguiendo cables? (para rechazar ciclos al cablear). */
export function reaches(t: Traps, from: number, to: number): boolean {
  if (from === to) return true;
  const seen = new Uint8Array(t.count);
  const stack = [from];
  seen[from] = 1;
  while (stack.length > 0) {
    const u = stack.pop() ?? 0;
    for (let w = 0; w < t.wireCount; w++) {
      if (t.wireFrom[w] !== u) continue;
      const v = t.wireTo[w] ?? 0;
      if (v === to) return true;
      if (seen[v] === 1) continue;
      seen[v] = 1;
      stack.push(v);
    }
  }
  return false;
}
