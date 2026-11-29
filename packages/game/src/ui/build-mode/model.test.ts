import { CONTENT } from '@barbecho/content';
import { createFrame } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import {
  choosePort,
  createBuildState,
  dragTile,
  ghostCosts,
  lightsOwnCell,
  nodeAction,
  nodeAt,
  NO_NODE,
  pickPiece,
  pressTile,
  releaseTile,
  toggleBuild,
} from './model';

const kind = (id: string): number => CONTENT.componentOrder.indexOf(id);
const items = Object.keys(CONTENT.items).sort();

/** Frame con piezas [id estable, componente, x, y] y algo de chatarra en la mochila. */
function frameWith(pieces: [number, string, number, number][], scrap = 0): ReturnType<typeof createFrame> {
  const f = createFrame(1, 1);
  pieces.forEach(([id, c, x, y], r) => {
    f.traps.id[r] = id;
    f.traps.kind[r] = kind(c);
    f.traps.x[r] = x;
    f.traps.y[r] = y;
    f.traps.x2[r] = x;
    f.traps.y2[r] = y;
  });
  f.traps.count = pieces.length;
  f.bpItem[0] = items.indexOf('scrap') + 1;
  f.bpQty[0] = scrap;
  f.backpackCount = 1;
  return f;
}

const tap = (s: ReturnType<typeof createBuildState>, f: ReturnType<typeof createFrame>, x: number, y: number) => {
  pressTile(s, f, x, y);
  return releaseTile(s, f, CONTENT);
};

describe('build-mode', () => {
  it('coloca la pieza elegida en la casilla tocada cuando hay pieza en la paleta', () => {
    const s = createBuildState();
    toggleBuild(s);
    pickPiece(s, 'photocell', 4, 4);
    expect(tap(s, frameWith([]), 5, 3)).toEqual({
      type: 'trapPlace',
      component: 'photocell',
      x: 5,
      y: 3,
      x2: 5,
      y2: 3,
    });
    expect(s.piece).toBe('photocell'); // se queda elegida para colocar otra igual
  });

  it('tiende el cable trampa arrastrando, o con dos toques cuando no se arrastra', () => {
    const s = createBuildState();
    const f = frameWith([]);
    pickPiece(s, 'tripwire', 0, 0);
    pressTile(s, f, 2, 2);
    dragTile(s, 3, 2);
    dragTile(s, 5, 2);
    expect(releaseTile(s, f, CONTENT)).toMatchObject({ type: 'trapPlace', x: 2, y: 2, x2: 5, y2: 2 });
    expect(tap(s, f, 1, 1)).toBeNull();
    expect(s.tripPending).toBe(true);
    expect(tap(s, f, 1, 4)).toMatchObject({ x: 1, y: 1, x2: 1, y2: 4 });
    expect(s.tripPending).toBe(false);
  });

  it('da el total del cable trampa por casilla contra la mochila', () => {
    const s = createBuildState();
    pickPiece(s, 'tripwire', 0, 0);
    Object.assign(s.ghost, { x: 0, y: 0, x2: 3, y2: 1 });
    const per = CONTENT.components['tripwire']?.cost[0];
    const [cost] = ghostCosts(s, frameWith([]), CONTENT);
    expect(cost?.need).toBe((per?.qty ?? 0) * 4);
  });

  it('cablea tocando origen y destino, con menú de puerto cuando el destino tiene varios', () => {
    const f = frameWith([
      [1, 'photocell', 2, 2],
      [2, 'spotlight', 12, 2],
      [3, 'battery', 2, 4],
      [4, 'logic-and', 5, 5],
    ]);
    const s = createBuildState();
    expect(tap(s, f, 2, 2)).toBeNull();
    expect(s.node).toBe(1);
    expect(tap(s, f, 12, 2)).toEqual({ type: 'trapWire', from: 1, to: 2, port: 'in' });
    tap(s, f, 2, 4); // batería → foco: solo corriente
    expect(tap(s, f, 12, 2)).toEqual({ type: 'trapWire', from: 3, to: 2, port: 'power' });
    tap(s, f, 2, 2);
    expect(tap(s, f, 5, 5)).toBeNull();
    expect(s.port?.ports).toEqual(['a', 'b']);
    expect(choosePort(s, 1)).toEqual({ type: 'trapWire', from: 1, to: 4, port: 'b' });
    expect(s.port).toBeNull();
  });

  it('suelta la pieza seleccionada cuando se toca otra vez o el suelo vacío', () => {
    const f = frameWith([[7, 'pit', 3, 3]]);
    const s = createBuildState();
    tap(s, f, 3, 3);
    tap(s, f, 3, 3);
    expect(s.node).toBe(NO_NODE);
    tap(s, f, 3, 3);
    expect(tap(s, f, 0, 0)).toBeNull();
    expect(s.node).toBe(NO_NODE);
  });

  it('prueba, rearma y retira la pieza seleccionada', () => {
    const s = createBuildState();
    s.node = 9;
    expect(nodeAction(s, 'test')).toEqual({ type: 'trapTest', id: 9 });
    expect(nodeAction(s, 'rearm')).toEqual({ type: 'trapRearm', id: 9 });
    expect(nodeAction(s, 'remove')).toEqual({ type: 'trapRemove', id: 9 });
    expect(s.node).toBe(NO_NODE);
  });

  it('encuentra la pieza por cualquiera de las dos estacas del cable trampa', () => {
    const f = frameWith([[5, 'tripwire', 1, 1]]);
    f.traps.x2[0] = 4;
    expect(nodeAt(f, 4, 1)).toBe(5);
    expect(nodeAt(f, 2, 1)).toBe(NO_NODE);
  });

  it('avisa cuando el foco cableado alumbra su propia fotocélula', () => {
    const radius =
      CONTENT.components['spotlight']?.behavior === 'spotlight' ? CONTENT.components['spotlight'].radius : 0;
    const near = frameWith([
      [1, 'photocell', 0, 0],
      [2, 'spotlight', radius - 1, 0],
    ]);
    const far = frameWith([
      [1, 'photocell', 0, 0],
      [2, 'spotlight', radius + 2, 0],
    ]);
    expect(lightsOwnCell(near, CONTENT, 1, 2)).toBe(true);
    expect(lightsOwnCell(far, CONTENT, 1, 2)).toBe(false);
    expect(lightsOwnCell(near, CONTENT, 2, 1)).toBe(false);
  });

  it('cierra el modo sin dejar nada a medias', () => {
    const s = createBuildState();
    toggleBuild(s);
    pickPiece(s, 'pit', 1, 1);
    s.node = 3;
    toggleBuild(s);
    expect(s).toMatchObject({ open: false, piece: null, node: NO_NODE, tripPending: false, port: null });
  });
});
