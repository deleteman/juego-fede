// Campos de estímulo (GDD, «Sistema de estímulos»). Olor y esporas: rejillas de celdas de
// cellTiles×cellTiles con doble buffer (se lee de `smell`, se escribe en el de FieldScratch, se
// intercambian). Sonido: tabla SoA de pulsos que se expanden y decaen. Luz: tabla SoA de fuentes.
// Lo derivado (buffer de escritura, rejilla de luz) vive en FieldScratch, fuera del World: todo
// lo que hay en World se guarda (ADR 0002) y en memoria es igual a lo que se carga.
import type { Content } from '@barbecho/content';

export type Fields = {
  /** Celdas por lado; 0×0 = guardado anterior a los campos (ensureFields los crea). */
  cellsW: number;
  cellsH: number;
  cellTiles: number;
  smell: Float32Array;
  spores: Float32Array;

  /** Pulsos de sonido vivos: los válidos son [0, soundCount). Borrar = swap-remove. */
  soundCount: number;
  soundX: Float32Array;
  soundY: Float32Array;
  /** Intensidad actual: decae cada tick; el pulso se apaga al bajar de `sound.audible`. */
  soundLevel: Float32Array;
  /** Radio en tiles fijado al emitirse. */
  soundRadius: Float32Array;
  /** Ticks desde que se emitió: el frente está a age · speedTilesPerTick tiles. */
  soundAge: Uint16Array;
  /** Evento que lo provocó: lo que los zombies citarán como causa. */
  soundCause: Uint32Array;

  /** Fuentes de luz: las válidas son [0, lightCount). */
  lightCount: number;
  lightX: Float32Array;
  lightY: Float32Array;
  lightLevel: Float32Array;
  lightRadius: Float32Array;
  lightCause: Uint32Array;
};

/** Estado derivado de un Fields; no se guarda. Se crea la primera vez que se pide (no en el tick). */
export type FieldScratch = {
  smellNext: Float32Array;
  sporesNext: Float32Array;
  /** Luz por celda; todo 0 de día. Vale tras el `updateFields` del tick. */
  readonly light: Float32Array;
  /** 1 = recalcular `light` en el próximo tick. */
  lightDirty: number;
  /** Noche con la que se calculó `light` (−1 = nunca). */
  lightNight: number;
  /**
   * Alcance de cada pulso por rumbo (SOUND_RAYS por fila de pulso, en 1/REACH_UNIT de tile): hasta dónde lo oye un
   * zombie. Lo escribe `measureNewSounds` al tick de emitirse; solo lo lee el snapshot para dibujar la onda.
   */
  readonly soundReach: Uint8Array;
};

/** Rumbos en que se mide el alcance de un pulso; el rumbo r apunta a r · 2π / SOUND_RAYS desde +x, en sentido horario. */
export const SOUND_RAYS = 32;
/** Unidades por tile del alcance guardado en u8: hasta 63,75 tiles. */
export const REACH_UNIT = 4;

const scratches = new WeakMap<Fields, FieldScratch>();

export function fieldScratch(f: Fields): FieldScratch {
  const hit = scratches.get(f);
  if (
    hit !== undefined &&
    hit.light.length === f.smell.length &&
    hit.soundReach.length === f.soundLevel.length * SOUND_RAYS
  ) {
    return hit;
  }
  const n = f.smell.length;
  const s: FieldScratch = {
    smellNext: new Float32Array(n),
    sporesNext: new Float32Array(n),
    light: new Float32Array(n),
    lightDirty: 1,
    lightNight: -1,
    soundReach: new Uint8Array(f.soundLevel.length * SOUND_RAYS),
  };
  scratches.set(f, s);
  return s;
}

export function emptyFields(cellsW: number, cellsH: number, cellTiles: number, pulses: number, lights: number): Fields {
  const n = cellsW * cellsH;
  return {
    cellsW,
    cellsH,
    cellTiles,
    smell: new Float32Array(n),
    spores: new Float32Array(n),
    soundCount: 0,
    soundX: new Float32Array(pulses),
    soundY: new Float32Array(pulses),
    soundLevel: new Float32Array(pulses),
    soundRadius: new Float32Array(pulses),
    soundAge: new Uint16Array(pulses),
    soundCause: new Uint32Array(pulses),
    lightCount: 0,
    lightX: new Float32Array(lights),
    lightY: new Float32Array(lights),
    lightLevel: new Float32Array(lights),
    lightRadius: new Float32Array(lights),
    lightCause: new Uint32Array(lights),
  };
}

type FieldsContent = Pick<Content, 'terrain' | 'fields'>;

export function createFields(content: FieldsContent): Fields {
  const { cellTiles, sound, light } = content.fields;
  const { width, height } = content.terrain;
  return emptyFields(
    Math.ceil(width / cellTiles),
    Math.ceil(height / cellTiles),
    cellTiles,
    sound.maxPulses,
    light.maxSources,
  );
}

/** Guardados anteriores a los campos (v < 8) cargan 0×0: se crean vacíos al ligarlos a content. */
export function ensureFields(f: Fields, content: FieldsContent): void {
  if (f.cellsW !== 0) return;
  Object.assign(f, createFields(content));
}

/** Celda de un punto en tiles, recortada al borde del mapa. */
export function cellOf(f: Fields, x: number, y: number): number {
  const cx = Math.min(f.cellsW - 1, Math.max(0, Math.floor(x / f.cellTiles)));
  const cy = Math.min(f.cellsH - 1, Math.max(0, Math.floor(y / f.cellTiles)));
  return cy * f.cellsW + cx;
}

/** Suma olor en la celda de (x, y). Sin efecto si `amount` no es positivo. */
export function depositSmell(f: Fields, x: number, y: number, amount: number): void {
  if (!(amount > 0)) return;
  const i = cellOf(f, x, y);
  f.smell[i] = (f.smell[i] ?? 0) + amount;
}

/** Suma esporas en la celda de (x, y). Sin efecto si `amount` no es positivo. */
export function depositSpores(f: Fields, x: number, y: number, amount: number): void {
  if (!(amount > 0)) return;
  const i = cellOf(f, x, y);
  f.spores[i] = (f.spores[i] ?? 0) + amount;
}

/**
 * Emite un pulso de sonido. Si la tabla está llena pisa al más débil, salvo que el nuevo lo sea más.
 * Devuelve false si no se emitió.
 */
export function emitSound(
  f: Fields,
  sound: Content['fields']['sound'],
  x: number,
  y: number,
  loudness: number,
  cause: number,
): boolean {
  if (!(loudness >= sound.audible)) return false;
  let slot = f.soundCount;
  if (slot >= f.soundLevel.length) {
    slot = 0;
    for (let i = 1; i < f.soundCount; i++) if ((f.soundLevel[i] ?? 0) < (f.soundLevel[slot] ?? 0)) slot = i;
    if ((f.soundLevel[slot] ?? 0) >= loudness) return false;
  } else {
    f.soundCount++;
  }
  f.soundX[slot] = x;
  f.soundY[slot] = y;
  f.soundLevel[slot] = loudness;
  f.soundRadius[slot] = loudness * sound.tilesPerLoudness;
  f.soundAge[slot] = 0;
  f.soundCause[slot] = cause;
  return true;
}

/** Quita el pulso `i` moviendo el último a su hueco; el hueco queda a cero. */
export function removeSound(f: Fields, i: number): void {
  const last = f.soundCount - 1;
  if (i !== last) {
    f.soundX[i] = f.soundX[last] ?? 0;
    f.soundY[i] = f.soundY[last] ?? 0;
    f.soundLevel[i] = f.soundLevel[last] ?? 0;
    f.soundRadius[i] = f.soundRadius[last] ?? 0;
    f.soundAge[i] = f.soundAge[last] ?? 0;
    f.soundCause[i] = f.soundCause[last] ?? 0;
  }
  // Las filas de alcance siguen a su pulso; copia a mano (sim.md: nada de TypedArray.prototype.set en el tick).
  const reach = fieldScratch(f).soundReach;
  for (let r = 0; r < SOUND_RAYS; r++) {
    if (i !== last) reach[i * SOUND_RAYS + r] = reach[last * SOUND_RAYS + r] ?? 0;
    reach[last * SOUND_RAYS + r] = 0;
  }
  f.soundX[last] = 0;
  f.soundY[last] = 0;
  f.soundLevel[last] = 0;
  f.soundRadius[last] = 0;
  f.soundAge[last] = 0;
  f.soundCause[last] = 0;
  f.soundCount = last;
}

/** Añade una fuente de luz; devuelve su fila o −1 si no cabe. Las filas cambian al quitar otras. */
export function addLight(f: Fields, x: number, y: number, level: number, radius: number, cause: number): number {
  if (f.lightCount >= f.lightLevel.length || !(level > 0) || !(radius > 0)) return -1;
  const i = f.lightCount++;
  f.lightX[i] = x;
  f.lightY[i] = y;
  f.lightLevel[i] = level;
  f.lightRadius[i] = radius;
  f.lightCause[i] = cause;
  fieldScratch(f).lightDirty = 1;
  return i;
}

/** La luz se rehace en el próximo paso de fields (un muro o un árbol que deja de tapar). */
export function markLightDirty(f: Fields): void {
  fieldScratch(f).lightDirty = 1;
}

/** Fila de la fuente de luz con causa `cause`, o −1. */
export function lightOf(f: Fields, cause: number): number {
  for (let k = 0; k < f.lightCount; k++) if (f.lightCause[k] === cause) return k;
  return -1;
}

/** Quita la fuente `i` moviendo la última a su hueco. */
export function removeLight(f: Fields, i: number): void {
  const last = f.lightCount - 1;
  if (i < 0 || i > last) return;
  if (i !== last) {
    f.lightX[i] = f.lightX[last] ?? 0;
    f.lightY[i] = f.lightY[last] ?? 0;
    f.lightLevel[i] = f.lightLevel[last] ?? 0;
    f.lightRadius[i] = f.lightRadius[last] ?? 0;
    f.lightCause[i] = f.lightCause[last] ?? 0;
  }
  f.lightX[last] = 0;
  f.lightY[last] = 0;
  f.lightLevel[last] = 0;
  f.lightRadius[last] = 0;
  f.lightCause[last] = 0;
  f.lightCount = last;
  fieldScratch(f).lightDirty = 1;
}
