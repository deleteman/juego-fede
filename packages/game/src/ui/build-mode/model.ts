// Modelo del modo montar (3.3a2b): qué pieza está elegida, qué pieza colocada está seleccionada (origen del cable y
// de Probar · Rearmar · Retirar), dónde va el fantasma y qué comando sale de cada toque. Puro: se prueba sin Phaser.
// Lo escribe la UI y lo dibujan World (rejilla, fantasma, cable en curso) y la UI (paleta, acciones, menú de puerto).
// No decide nada del juego: si la casilla vale, si hay material o si el cable encaja lo dice la sim con `trap.rejected`;
// aquí solo se leen sus reglas exportadas (`wirePorts`, `tripwireTileCount`).
import type { Content } from '@barbecho/content';
import { tripwireTileCount, wirePorts, type Command, type SnapshotFrame } from '@barbecho/sim';
import { costOf, type Cost } from '../cost';

export const NO_NODE = -1;

export type BuildState = {
  open: boolean;
  /** Pieza elegida en la paleta (id de content) o null. */
  piece: string | null;
  /** Pieza colocada seleccionada (id estable de la sim) o NO_NODE. */
  node: number;
  /** Fantasma: tile de la pieza y, para el cable trampa, tile de la segunda estaca. */
  readonly ghost: { x: number; y: number; x2: number; y2: number };
  /** Dedo en el mundo: el fantasma lo sigue. */
  pressing: boolean;
  /** El toque empezó sobre esta pieza colocada (NO_NODE si sobre una casilla vacía). */
  pressNode: number;
  /** Cable trampa con la primera estaca puesta, esperando el toque de la segunda. */
  tripPending: boolean;
  /** Menú de puerto abierto: el cable va de `from` a `to` y hay que elegir entre `ports`. */
  port: { readonly from: number; readonly to: number; readonly ports: readonly string[] } | null;
};

export function createBuildState(): BuildState {
  return {
    open: false,
    piece: null,
    node: NO_NODE,
    ghost: { x: 0, y: 0, x2: 0, y2: 0 },
    pressing: false,
    pressNode: NO_NODE,
    tripPending: false,
    port: null,
  };
}

/** Abre o cierra el modo; al cerrarlo no queda nada a medias. */
export function toggleBuild(s: BuildState): void {
  const open = !s.open;
  Object.assign(s, createBuildState(), { open, ghost: s.ghost });
}

const componentAt = (content: Content, frame: Readonly<SnapshotFrame>, row: number) =>
  content.components[content.componentOrder[frame.traps.kind[row] ?? 0] ?? ''];

/** Id de la pieza colocada en el tile (x, y) (o en la segunda estaca de un cable trampa), o NO_NODE. */
export function nodeAt(frame: Readonly<SnapshotFrame>, x: number, y: number): number {
  const t = frame.traps;
  for (let r = 0; r < t.count; r++) {
    if ((t.x[r] === x && t.y[r] === y) || (t.x2[r] === x && t.y2[r] === y)) return t.id[r] ?? NO_NODE;
  }
  return NO_NODE;
}

/** Fila del snapshot de la pieza `id`, o −1. */
export function rowOf(frame: Readonly<SnapshotFrame>, id: number): number {
  const t = frame.traps;
  for (let r = 0; r < t.count; r++) if (t.id[r] === id) return r;
  return -1;
}

/** Elige (o suelta, si ya lo estaba) una pieza de la paleta; el fantasma aparece en (fx, fy), delante del jugador. */
export function pickPiece(s: BuildState, id: string, fx: number, fy: number): void {
  s.piece = s.piece === id ? null : id;
  s.node = NO_NODE;
  s.tripPending = false;
  s.port = null;
  Object.assign(s.ghost, { x: fx, y: fy, x2: fx, y2: fy });
}

/** Dedo abajo en el tile (x, y) del mundo. */
export function pressTile(s: BuildState, frame: Readonly<SnapshotFrame>, x: number, y: number): void {
  s.pressing = true;
  s.pressNode = s.tripPending ? NO_NODE : nodeAt(frame, x, y);
  if (s.pressNode !== NO_NODE) return;
  if (s.tripPending) Object.assign(s.ghost, { x2: x, y2: y });
  else Object.assign(s.ghost, { x, y, x2: x, y2: y });
}

/** Dedo arrastrado al tile (x, y): mueve el fantasma (o la segunda estaca del cable trampa). */
export function dragTile(s: BuildState, x: number, y: number): void {
  if (!s.pressing || s.pressNode !== NO_NODE) return;
  if (s.piece === 'tripwire' || s.tripPending) Object.assign(s.ghost, { x2: x, y2: y });
  else Object.assign(s.ghost, { x, y, x2: x, y2: y });
}

/** Dedo arriba: el comando que sale (colocar o cablear), o null. Puede abrir el menú de puerto. */
export function releaseTile(s: BuildState, frame: Readonly<SnapshotFrame>, content: Content): Command | null {
  if (!s.pressing) return null;
  s.pressing = false;
  const hit = s.pressNode;
  s.pressNode = NO_NODE;
  if (hit !== NO_NODE) return tapNode(s, frame, content, hit);
  if (s.node !== NO_NODE) {
    s.node = NO_NODE; // tocar suelo vacío suelta la pieza seleccionada
    return null;
  }
  if (s.piece === null) return null;
  const g = s.ghost;
  if (s.piece === 'tripwire' && !s.tripPending && g.x === g.x2 && g.y === g.y2) {
    s.tripPending = true; // un toque sin arrastrar: la primera estaca, la segunda con el siguiente toque
    return null;
  }
  s.tripPending = false;
  return { type: 'trapPlace', component: s.piece, x: g.x, y: g.y, x2: g.x2, y2: g.y2 };
}

function tapNode(s: BuildState, frame: Readonly<SnapshotFrame>, content: Content, id: number): Command | null {
  if (s.node === NO_NODE || s.node === id) {
    s.node = s.node === id ? NO_NODE : id;
    s.piece = null;
    s.tripPending = false;
    return null;
  }
  const from = s.node;
  const a = componentAt(content, frame, rowOf(frame, from));
  const b = componentAt(content, frame, rowOf(frame, id));
  const ports = a === undefined || b === undefined ? [] : wirePorts(a, b);
  s.node = NO_NODE;
  if (ports.length > 1) {
    s.port = { from, to: id, ports };
    return null;
  }
  // Sin puerto que encaje, el cable va igual: la sim lo rechaza y la Crónica dice por qué.
  return { type: 'trapWire', from, to: id, port: ports[0] ?? 'in' };
}

/** Elige el puerto `i` del menú abierto. */
export function choosePort(s: BuildState, i: number): Command | null {
  const p = s.port;
  s.port = null;
  const port = p?.ports[i];
  return p === null || port === undefined ? null : { type: 'trapWire', from: p.from, to: p.to, port };
}

export const NODE_ACTIONS = ['test', 'rearm', 'remove'] as const;
export type NodeAction = (typeof NODE_ACTIONS)[number];

/** Probar · Rearmar · Retirar sobre la pieza seleccionada. */
export function nodeAction(s: BuildState, action: NodeAction): Command | null {
  const id = s.node;
  if (id === NO_NODE) return null;
  if (action === 'remove') s.node = NO_NODE;
  const type = action === 'test' ? 'trapTest' : action === 'rearm' ? 'trapRearm' : 'trapRemove';
  return { type, id };
}

/** Coste del fantasma (el cable trampa, por casilla y con el total al arrastrar), contra la mochila. */
export function ghostCosts(s: BuildState, frame: Readonly<SnapshotFrame>, content: Content): Cost[] {
  const def = s.piece === null ? undefined : content.components[s.piece];
  if (def === undefined) return [];
  const g = s.ghost;
  const n = def.behavior === 'tripwire' ? tripwireTileCount(g.x, g.y, g.x2, g.y2) : 1;
  return def.cost.map((a) => costOf(frame, content, a.item, a.qty * n));
}

/**
 * True si el cable de `from` a `to` une una fotocélula con un foco que la alumbra: el foco la taparía de luz
 * al encenderse y parpadearía. Aviso de UI con el radio de content; la sim no lo impide.
 */
export function lightsOwnCell(frame: Readonly<SnapshotFrame>, content: Content, from: number, to: number): boolean {
  const a = rowOf(frame, from);
  const b = rowOf(frame, to);
  const cell = componentAt(content, frame, a);
  const spot = componentAt(content, frame, b);
  if (cell?.behavior !== 'photocell' || spot?.behavior !== 'spotlight') return false;
  const t = frame.traps;
  const dx = (t.x[a] ?? 0) - (t.x[b] ?? 0);
  const dy = (t.y[a] ?? 0) - (t.y[b] ?? 0);
  return dx * dx + dy * dy <= spot.radius * spot.radius;
}
