// Cadáveres (3.2b): una pila por casilla que dejan las muertes por arma, cuchilla y foso (el fuego no deja).
// Se guarda la pila y la última muerte de cada casilla (causa del nodo que brote ahí); lo que choca (`trees.heaped`)
// se deriva al cargar.
import type { Content } from '@barbecho/content';
import { NO_EVENT } from './world';

export type Corpses = {
  width: number;
  height: number;
  /** Cadáveres en cada tile (0–255); índice = y · width + x. */
  pile: Uint8Array;
  /** Id del evento de la última muerte que sumó a la pila de cada tile; NO_EVENT si no hay pila. */
  event: Uint32Array;
  /** Tiles con pila: si es 0, nadie recorre las pilas. */
  count: number;
};

export function emptyCorpses(width: number, height: number): Corpses {
  const n = width * height;
  return { width, height, pile: new Uint8Array(n), event: new Uint32Array(n).fill(NO_EVENT), count: 0 };
}

export function createCorpses(content: Pick<Content, 'terrain'>): Corpses {
  return emptyCorpses(content.terrain.width, content.terrain.height);
}

/** Guardados anteriores a v24 cargan 0×0: empiezan sin cadáveres al ligarlos a content. */
export function ensureCorpsesSize(c: Corpses, content: Pick<Content, 'terrain'>): void {
  const { width, height } = content.terrain;
  if (c.width === width && c.height === height) return;
  Object.assign(c, emptyCorpses(width, height));
}
