// Fuego: casillas ardiendo, su causa y la ceniza que dejan (ADR 0002: todo esto se guarda).
import type { Content } from '@barbecho/content';
import { NO_EVENT } from './world';

/** Qué arde en una casilla: lo que nombra la Crónica cuando el fuego pasa de una clase a otra. */
export const FUEL = { grass: 0, wood: 1, crop: 2, withered: 3 } as const;

export type Fire = {
  width: number;
  height: number;
  /** Pasos que le quedan ardiendo a cada tile (0 = no arde). */
  left: Uint16Array;
  /** Clase de FUEL de lo que arde en cada tile (vale mientras `left > 0`). */
  kind: Uint8Array;
  /** Id del evento que prendió cada tile: causa de lo que provoque al propagarse. */
  cause: Uint32Array;
  /** Horas que le quedan en ceniza a cada tile (0 = no es ceniza); la ceniza no arde. */
  ash: Uint16Array;
  /** Tiles ardiendo (las primeras `count` filas). */
  burning: Uint16Array;
  count: number;
  /** Tiles con ceniza: si es 0, la pasada horaria no recorre el mapa. */
  ashCount: number;
  /** Id del `fire.ignited` que abrió el incendio en curso (causa de su luz y de su final), o NO_EVENT. */
  episode: number;
  /** Tiles que ha quemado el incendio en curso. */
  burned: number;
  /** Pasos del incendio en curso: marca el crepitar. */
  steps: number;
};

export function emptyFire(width: number, height: number, cap: number): Fire {
  const n = width * height;
  return {
    width,
    height,
    left: new Uint16Array(n),
    kind: new Uint8Array(n),
    cause: new Uint32Array(n),
    ash: new Uint16Array(n),
    burning: new Uint16Array(cap),
    count: 0,
    ashCount: 0,
    episode: NO_EVENT,
    burned: 0,
    steps: 0,
  };
}

type FireContent = Pick<Content, 'terrain' | 'fire'>;

export function createFire(content: FireContent): Fire {
  return emptyFire(content.terrain.width, content.terrain.height, content.fire.maxBurning);
}

/** Guardados anteriores al fuego (v < 12) cargan 0×0: se crea con el terreno al ligarlo a content. */
export function ensureFire(f: Fire, content: FireContent): void {
  if (f.width !== 0) return;
  Object.assign(f, createFire(content));
}
