// Profundidad de dibujo del mundo. Lo que va a ras de suelo y lo que tapa (copas, tejados, cielo) tiene capa fija;
// lo que se alza (jugador, zombies, troncos, lugares, muros y muebles) se ordena por la Y de su base dentro de la
// franja [Y_FROM, Y_TO): más abajo en pantalla, más delante. Solo números: nada se crea por frame.
import { CONTENT } from '@barbecho/content';
import { TILE } from '../app';
import { opaqueBottom } from './sheet';

/** Franja del orden por Y: sobre las sombras, bajo el marco del objetivo y los efectos. */
const Y_FROM = 1;
const Y_TO = 1.8;
const WORLD_PX = CONTENT.terrain.height * TILE;

export const DEPTH = {
  ground: 0,
  /** Suelo de los solares (cimientos): sobre el mapa, bajo los cultivos y las sombras. */
  siteFloor: 0.4,
  crops: 0.5,
  /** Ondas y huellas en el agua: sobre los charcos (crops + 0.04), bajo los cultivos y los muebles. */
  water: 0.545,
  /** Marcas chamuscadas en el suelo: sobre el agua, bajo las sombras. */
  scorch: 0.55,
  /** Sombras proyectadas (objetos y jugador): sobre el suelo y los cultivos, bajo lo que se alza. */
  shadows: 0.9,
  /** Marco del objetivo y línea de puntería: sobre todo lo que se alza, para que un tronco no los tape. */
  target: 2.2,
  /** Chispas, humo, ceniza, polvo, esporas y estrellitas: sobre el jugador, bajo copas y tejados. */
  fx: 2.5,
  /** Copas de los árboles y tejados: tapan al que pasa detrás. */
  occlusion: 3,
  sky: 10,
  /** Ondas de sonido con su alcance: sobre la noche, que es cuando más importa leer hasta dónde llega un ruido. */
  sound: 10.5,
  /** Overlay de campos del debug: sobre la noche, para leerlo también de noche. */
  debug: 11,
} as const;

/** Lo que se mueve gana el empate a lo que está quieto en su misma fila: menos de un píxel de la franja. */
export const MOVER_BIAS = (Y_TO - Y_FROM) / WORLD_PX / 4;

/** Profundidad de algo cuya base (el borde de abajo, donde toca el suelo) está en `baseYpx` px de mundo. */
export function ySort(baseYpx: number): number {
  const k = baseYpx <= 0 ? 0 : baseYpx >= WORLD_PX ? 1 : baseYpx / WORLD_PX;
  return Y_FROM + k * (Y_TO - Y_FROM) * 0.999;
}

/** Profundidad de un sprite de un tile cuyo borde de arriba está en `topPx`: su base es la última fila opaca. */
export function ySortFrame(topPx: number, frame: number): number {
  return ySort(topPx + opaqueBottom(frame) + 1);
}
