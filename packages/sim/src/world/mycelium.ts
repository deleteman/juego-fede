// Micelio: esporulación por casilla del mapa (0–100) y lista de nodos (ADR 0002: todo esto se guarda).
import type { Content } from '@barbecho/content';
import { NO_EVENT } from './world';

export type Mycelium = {
  width: number;
  height: number;
  /** Esporulación por tile en [0, 100]; índice = y · width + x. */
  spore: Float32Array;
  /** Tile de cada nodo (las primeras `nodeCount` filas). */
  nodeTile: Uint16Array;
  /** Id del evento `mycelium.node` con que brotó: causa de lo que el nodo provoque. */
  nodeEvent: Uint32Array;
  nodeCount: number;
  /** Tick + 1 del último nodo que brotó (0 = ninguno): la red fructifica de a uno. */
  lastSprout: number;
  /** Horas que le quedan encalado a cada tile (0 = sin cal): su esporulación no sube. */
  lime: Uint16Array;
  /** Tiles encalados: si es 0, la pasada horaria no los recorre. */
  limeCount: number;
};

type MyceliumContent = Pick<Content, 'terrain' | 'soils' | 'soilOrder' | 'mycelium'>;

/** Esporulación inicial desde la sombra y la humedad base del suelo de cada tile. */
export function createMycelium(content: MyceliumContent): Mycelium {
  const { terrain, mycelium } = content;
  const m = emptyMycelium(terrain.width, terrain.height, mycelium.node.max);
  for (let i = 0; i < terrain.width * terrain.height; i++) {
    const soil = content.soils[content.soilOrder[terrain.soil[i] ?? 0] ?? ''];
    const s = mycelium.initial.shade * (terrain.shade[i] ?? 0) + mycelium.initial.moisture * (soil?.baseMoisture ?? 0);
    m.spore[i] = Math.min(s, mycelium.saturation - 1); // nadie empieza siendo nodo
  }
  return m;
}

export function emptyMycelium(width: number, height: number, nodeCap: number): Mycelium {
  return {
    width,
    height,
    spore: new Float32Array(width * height),
    nodeTile: new Uint16Array(nodeCap),
    nodeEvent: new Uint32Array(nodeCap).fill(NO_EVENT),
    nodeCount: 0,
    lastSprout: 0,
    lime: new Uint16Array(width * height),
    limeCount: 0,
  };
}

/** Guardados anteriores al micelio (v < 11) cargan 0×0: se crea con el terreno al ligarlo a content. */
export function ensureMycelium(m: Mycelium, content: MyceliumContent): void {
  if (m.width !== 0) return;
  Object.assign(m, createMycelium(content));
}

/** Quita el nodo de la fila `k` moviendo el último a su hueco. */
export function removeNode(m: Mycelium, k: number): void {
  const last = m.nodeCount - 1;
  if (k < 0 || k > last) return;
  m.nodeTile[k] = m.nodeTile[last] ?? 0;
  m.nodeEvent[k] = m.nodeEvent[last] ?? NO_EVENT;
  m.nodeTile[last] = 0;
  m.nodeEvent[last] = NO_EVENT;
  m.nodeCount = last;
}

/** Fila del nodo en el tile `t`, o −1. O(nodos). */
export function nodeAt(m: Mycelium, t: number): number {
  for (let k = 0; k < m.nodeCount; k++) if (m.nodeTile[k] === t) return k;
  return -1;
}
