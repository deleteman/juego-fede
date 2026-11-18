// Tablas derivadas del contenido para el fuego: se calculan una vez por bundle (no por tick).
import type { Content } from '@barbecho/content';
import { TILLED, type Farm } from '../world/farm';
import { FUEL } from '../world/fire';

/** Escala del combustible en enteros: 255 = combustible 1. */
export const FUEL_SCALE = 255;

export type FireTables = {
  /** Combustible del tile sin cultivo ni labrar, en [0, FUEL_SCALE]: madera bajo una estructura, si no el del suelo. */
  readonly staticFuel: Uint8Array;
  /** FUEL.wood bajo una estructura, FUEL.grass si no. */
  readonly staticKind: Uint8Array;
  /** Combustible del suelo solo: el de un tile despejado al talar el árbol que tenía. */
  readonly soilFuel: Uint8Array;
  readonly cropFuel: number;
  readonly witheredFuel: number;
  /**
   * Probabilidad base de prender por rumbo de viento y lado: índice 4 · rumbo + lado (0 = −x, 1 = +x, 2 = −y, 3 = +y).
   * spreadChance × (1 + windBias · coseno entre el lado y hacia dónde sopla).
   */
  readonly sideChance: Float64Array;
};

/** Desplazamiento en x e y de cada lado. */
export const SIDE_DX = [-1, 1, 0, 0] as const;
export const SIDE_DY = [0, 0, -1, 1] as const;

const cache = new WeakMap<Content, FireTables>();

export function fireTables(content: Content): FireTables {
  const hit = cache.get(content);
  if (hit !== undefined) return hit;
  const { terrain, fire } = content;
  const n = terrain.width * terrain.height;
  const staticFuel = new Uint8Array(n);
  const staticKind = new Uint8Array(n);
  const soilFuel = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const wood = terrain.blocked[i] === 1 || terrain.covered[i] === 1;
    const soil = content.soils[content.soilOrder[terrain.soil[i] ?? 0] ?? ''];
    const fuel = wood ? fire.fuel.wood : (soil?.flammability ?? 0);
    staticFuel[i] = Math.round(fuel * FUEL_SCALE);
    staticKind[i] = wood ? FUEL.wood : FUEL.grass;
    soilFuel[i] = Math.round((soil?.flammability ?? 0) * FUEL_SCALE);
  }
  const sideChance = new Float64Array(32);
  for (let d = 0; d < 8; d++) {
    // El viento «del norte» (rumbo 0) sopla hacia el sur (+y); los rumbos giran en sentido horario (como fields).
    const a = (d * Math.PI) / 4;
    const wx = -Math.sin(a);
    const wy = Math.cos(a);
    for (let s = 0; s < 4; s++) {
      const dot = (SIDE_DX[s] ?? 0) * wx + (SIDE_DY[s] ?? 0) * wy;
      sideChance[4 * d + s] = fire.spreadChance * (1 + fire.windBias * dot);
    }
  }
  const tables: FireTables = {
    staticFuel,
    staticKind,
    soilFuel,
    cropFuel: Math.round(fire.fuel.crop * FUEL_SCALE),
    witheredFuel: Math.round(fire.fuel.withered * FUEL_SCALE),
    sideChance,
  };
  cache.set(content, tables);
  return tables;
}

/** Combustible del tile `i` ahora mismo, en [0, FUEL_SCALE]. Labrado y vacío no arde: un cortafuegos. */
export function fuelAt(t: FireTables, farm: Farm, cleared: Uint8Array, i: number): number {
  if ((farm.crop[i] ?? 0) !== 0) return t.cropFuel;
  const tilled = farm.tilled[i] ?? 0;
  if (tilled === TILLED.withered) return t.witheredFuel;
  if (tilled === TILLED.yes) return 0;
  return cleared[i] === 1 ? (t.soilFuel[i] ?? 0) : (t.staticFuel[i] ?? 0);
}

/** Clase de FUEL de lo que arde en el tile `i`. */
export function fuelKindAt(t: FireTables, farm: Farm, cleared: Uint8Array, i: number): number {
  if ((farm.crop[i] ?? 0) !== 0) return FUEL.crop;
  if (farm.tilled[i] === TILLED.withered) return FUEL.withered;
  return cleared[i] === 1 ? FUEL.grass : (t.staticKind[i] ?? FUEL.grass);
}
