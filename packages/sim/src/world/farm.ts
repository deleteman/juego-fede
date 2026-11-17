// Rejilla de la granja en struct of arrays: un valor por tile del mapa (índice = y · width + x).
import type { Content } from '@barbecho/content';

export type Farm = {
  width: number;
  height: number;
  /** Humedad del suelo en [0, 1]; existe en todos los tiles, labrados o no. */
  moisture: Float32Array;
  /** 0 = sin labrar · 1 = labrado · 2 = restos de un cultivo marchito sobre tierra apelmazada (se vuelve a labrar). */
  tilled: Uint8Array;
  /** 0 = vacío; si no, índice + 1 en `cropIds`. */
  crop: Uint8Array;
  /**
   * [0, 1): creciendo · 1: listo · (1, 2): listo y pasándose, con frescura en la planta 2 − growth · 2: se pudre.
   */
  growth: Float32Array;
  /** Horas seguidas por debajo de la banda de humedad del cultivo. */
  dryHours: Uint16Array;
  /** Id del evento `crop.planted`: causa de lo que le pase al cultivo. */
  plantEvent: Uint32Array;
  /** Agua sobre el suelo saturado, en [0, farm.puddle.maxDepth]; desde minDepth es un charco. */
  puddle: Float32Array;
  /** Horas seguidas que el cultivo del tile lleva bajo un charco (satura en 255). */
  soakHours: Uint8Array;
  /** Id del `puddle.formed` del episodio de charcos en curso: causa del chapoteo y de lo que ahoguen. */
  puddleEvent: number;
  /** Casillas encharcadas a la vez como máximo en el episodio en curso; 0 = no hay charcos. */
  puddlePeak: number;
  /**
   * Registro de cultivos que se han plantado alguna vez, solo crece. El guardado lo lleva por id:
   * añadir cultivos a content no desplaza los índices de una partida guardada.
   */
  cropIds: string[];
};

/** Valores de `Farm.tilled`. */
export const TILLED = { no: 0, yes: 1, withered: 2 } as const;

type FarmContent = Pick<Content, 'terrain' | 'soils' | 'soilOrder'>;

/** Rejilla del tamaño del terreno, sin labrar, con la humedad base de cada suelo. */
export function createFarm(content: FarmContent): Farm {
  const { width, height } = content.terrain;
  const farm = emptyFarm(width, height);
  for (let i = 0; i < width * height; i++) {
    const soilId = content.soilOrder[content.terrain.soil[i] ?? 0] ?? '';
    farm.moisture[i] = content.soils[soilId]?.baseMoisture ?? 0;
  }
  return farm;
}

export function emptyFarm(width: number, height: number): Farm {
  const n = width * height;
  return {
    width,
    height,
    moisture: new Float32Array(n),
    tilled: new Uint8Array(n),
    crop: new Uint8Array(n),
    growth: new Float32Array(n),
    dryHours: new Uint16Array(n),
    plantEvent: new Uint32Array(n),
    puddle: new Float32Array(n),
    soakHours: new Uint8Array(n),
    puddleEvent: 0xffffffff, // NO_EVENT (world.ts importa este módulo)
    puddlePeak: 0,
    cropIds: [],
  };
}

/** Guardados anteriores a la granja (v < 4) cargan con 0×0: se crea al ligar el World a su contenido. */
export function ensureFarm(farm: Farm, content: FarmContent): void {
  if (farm.width !== 0) return;
  Object.assign(farm, createFarm(content));
}

/** Índice + 1 del cultivo en el registro, añadiéndolo si es nuevo. */
export function cropSlot(farm: Farm, id: string): number {
  let i = farm.cropIds.indexOf(id);
  if (i < 0) i = farm.cropIds.push(id) - 1;
  return i + 1;
}
