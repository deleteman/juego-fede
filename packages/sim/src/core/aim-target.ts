// Apuntado del botón contextual: a qué se engancha el verbo según hacia dónde mira el jugador. Pura y sin
// asignaciones (corre por frame en el hilo principal sobre el snapshot); qué se hace en cada tile lo decide
// `contextAction`. Elige lo más cercano dentro del cono de `farm.aim` y, una vez enganchado, lo mantiene mientras
// siga a su alcance, ofrezca el mismo verbo y el jugador no se gire más allá de `releaseDegrees`.
import { HANDS, type Content } from '@barbecho/content';
import { CONTEXT, contextAction, createContextAction, type ContextAction } from './context-action';
import { PLAYER_FLAG, SNAP_FLAG, type SnapshotFrame } from './snapshot';
import { apartBySite } from '../world/sites';

/**
 * Enganche que guarda quien llama entre frames. `kind` es CONTEXT.none si no hay; con `attack`, (x, y) es el
 * punto del zombie enganchado (el snapshot no lleva ids: se le sigue por cercanía); si no, el tile.
 */
export type AimLock = { kind: number; x: number; y: number };

export function createAimLock(): AimLock {
  return { kind: CONTEXT.none, x: -1, y: -1 };
}

const scratch = createContextAction();
const DEG = Math.PI / 180;
/** Holgura del coseno: justo en el borde del cono (90° exactos) cuenta como dentro. */
const EPS = 1e-6;

/** Verbos que pertenecen al tile apuntado (no los de cualquier sitio: dormir, forcejear, el lugar más cercano). */
function onTile(a: Readonly<ContextAction>, tx: number, ty: number): boolean {
  return a.kind !== CONTEXT.none && a.kind !== CONTEXT.sleep && a.kind !== CONTEXT.struggle && a.x === tx && a.y === ty;
}

/** Coseno del ángulo entre la mirada (fx, fy) y el vector (dx, dy); 1 si el vector es nulo. */
function cosTo(fx: number, fy: number, dx: number, dy: number): number {
  const n = Math.sqrt((fx * fx + fy * fy) * (dx * dx + dy * dy));
  return n === 0 ? 1 : (fx * dx + fy * dy) / n;
}

/** Peso de la distancia según el ángulo: de frente cuenta tal cual; a 45°, ×1,6; a 90°, el triple. */
const score = (d: number, cos: number): number => d * (3 - 2 * cos);

function copy(from: Readonly<ContextAction>, to: ContextAction): ContextAction {
  to.kind = from.kind;
  to.x = from.x;
  to.y = from.y;
  to.place = from.place;
  to.choices = from.choices;
  return to;
}

function setLock(lock: AimLock, kind: number, x: number, y: number): void {
  lock.kind = kind;
  lock.x = x;
  lock.y = y;
}

/** Fila del zombie a golpear (de su lado de los muros y al alcance), o −1; actualiza el enganche. */
function aimZombie(
  frame: Readonly<SnapshotFrame>,
  content: Content,
  fx: number,
  fy: number,
  reach: number,
  lock: AimLock,
): number {
  const a = frame.agents;
  const { coneDegrees, releaseDegrees, trackTiles } = content.farm.aim;
  const px = frame.playerX;
  const py = frame.playerY;
  const tx = Math.floor(px);
  const ty = Math.floor(py);
  const r2 = reach * reach;
  const cone = Math.cos(coneDegrees * DEG) - EPS;
  const release = Math.cos(releaseDegrees * DEG) - EPS;
  const track2 = trackTiles * trackTiles;
  let kept = -1;
  let keptD = track2;
  let best = -1;
  let bestS = Infinity;
  let any = -1;
  let anyD = Infinity;
  for (let i = 0; i < a.count; i++) {
    const x = a.x[i] ?? 0;
    const y = a.y[i] ?? 0;
    const dx = x - px;
    const dy = y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 > r2 || apartBySite(frame.sites, content, tx, ty, Math.floor(x), Math.floor(y))) continue;
    const cos = cosTo(fx, fy, dx, dy);
    if (lock.kind === CONTEXT.attack && cos >= release) {
      const ld = (x - lock.x) * (x - lock.x) + (y - lock.y) * (y - lock.y);
      if (ld <= keptD) {
        kept = i;
        keptD = ld;
      }
    }
    const s = score(Math.sqrt(d2), cos);
    if (cos >= cone && s < bestS) {
      best = i;
      bestS = s;
    }
    if (d2 < anyD) {
      any = i;
      anyD = d2;
    }
  }
  // Con un zombie al alcance siempre se golpea (como antes): el del cono si lo hay; si no, el más cercano.
  const row = kept >= 0 ? kept : best >= 0 ? best : any;
  if (row >= 0) setLock(lock, CONTEXT.attack, a.x[row] ?? 0, a.y[row] ?? 0);
  return row;
}

/**
 * Qué hace el botón y sobre qué, mirando hacia (fx, fy) (componentes −1, 0 o 1). Rellena `out` como
 * `contextAction`; con `attack`, (x, y) es el punto del zombie (en tiles, con decimales). `lock` se lee y se
 * reescribe: es el enganche del frame anterior.
 */
export function aimTarget(
  frame: Readonly<SnapshotFrame>,
  content: Content,
  fx: number,
  fy: number,
  lock: AimLock,
  out: ContextAction,
  tool: string = HANDS,
): ContextAction {
  const px = frame.playerX;
  const py = frame.playerY;
  const ptx = Math.floor(px);
  const pty = Math.floor(py);
  const w = content.weapons[tool];
  const blocked = (frame.flags & SNAP_FLAG.sleeping) !== 0 || (frame.playerFlags & PLAYER_FLAG.grabbed) !== 0;
  if (!blocked && w?.delivery === 'melee') {
    const row = aimZombie(frame, content, fx, fy, w.reachTiles, lock);
    if (row >= 0) {
      contextAction(frame, content, ptx + fx, pty + fy, out, tool);
      if (out.kind === CONTEXT.attack) {
        out.x = frame.agents.x[row] ?? 0;
        out.y = frame.agents.y[row] ?? 0;
        return out;
      }
    }
  }
  if (blocked) {
    setLock(lock, CONTEXT.none, -1, -1);
    return contextAction(frame, content, ptx + fx, pty + fy, out, tool);
  }

  const { coneDegrees, releaseDegrees } = content.farm.aim;
  // El enganche a un tile se mantiene si sigue ofreciendo el mismo verbo (lo que incluye seguir a alcance).
  if (lock.kind !== CONTEXT.none && lock.kind !== CONTEXT.attack) {
    const lx = lock.x;
    const ly = lock.y;
    const cos = cosTo(fx, fy, lx + 0.5 - px, ly + 0.5 - py);
    if ((lx !== ptx || ly !== pty) && cos >= Math.cos(releaseDegrees * DEG) - EPS) {
      contextAction(frame, content, lx, ly, out, tool);
      if (out.kind === lock.kind && onTile(out, lx, ly)) return out;
    }
  }

  // Lo más cercano en el cono; a igual distancia gana lo que queda de frente.
  const cone = Math.cos(coneDegrees * DEG) - EPS;
  const r = Math.ceil(content.farm.reach) + 1;
  let bestS = Infinity;
  let found = false;
  for (let ty = pty - r; ty <= pty + r; ty++) {
    for (let tx = ptx - r; tx <= ptx + r; tx++) {
      if (tx === ptx && ty === pty) continue;
      const dx = tx + 0.5 - px;
      const dy = ty + 0.5 - py;
      const cos = cosTo(fx, fy, dx, dy);
      if (cos < cone) continue;
      const s = score(Math.sqrt(dx * dx + dy * dy), cos);
      if (s >= bestS) continue;
      contextAction(frame, content, tx, ty, scratch, tool);
      if (!onTile(scratch, tx, ty)) continue;
      copy(scratch, out);
      bestS = s;
      found = true;
    }
  }
  if (found) {
    setLock(lock, out.kind, out.x, out.y);
    return out;
  }
  // Nada en el cono: lo de siempre del tile de delante (el lugar más cercano, dormir, nada), sin enganche.
  setLock(lock, CONTEXT.none, -1, -1);
  return contextAction(frame, content, ptx + fx, pty + fy, out, tool);
}
