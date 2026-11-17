// Cómo se lee el suelo: cuánto oscurecen la sombra y la humedad, y de qué tamaño se pinta un charco.
// Puro y cuantizado, para repintar solo cuando cambia el nivel. No decide qué es un charco: eso viene del snapshot.

/** Niveles de humedad pintados: el byte del snapshot cambia a cada tick; el nivel, pocas veces al día. */
export const MOISTURE_LEVELS = 8;
/** Niveles de tamaño de charco (además del 0, que es «no hay»). */
export const PUDDLE_LEVELS = 6;

/** Opacidad máxima de la sombra de los árboles (sombra = 1). */
const SHADE_MAX = 0.32;
/**
 * La humedad empieza a oscurecer por encima de esta fracción: la pradera a su humedad de base (≈0,45, nivel 3) no
 * cambia. Tras una lluvia sube solo a los niveles 4–5 (seed 7), así que la curva es una raíz: los primeros
 * niveles por encima de la base ya se notan.
 */
const MOISTURE_FROM = 0.45;
const MOISTURE_MAX = 0.36;

export function shadeAlpha(shade: number): number {
  return Math.min(1, Math.max(0, shade)) * SHADE_MAX;
}

/** Byte de humedad (0–255) → nivel 0…MOISTURE_LEVELS−1. */
export function moistureLevel(byte: number): number {
  return Math.min(MOISTURE_LEVELS - 1, (byte * MOISTURE_LEVELS) >> 8);
}

export function moistureAlpha(level: number): number {
  const wet = level / (MOISTURE_LEVELS - 1);
  return Math.sqrt(Math.max(0, wet - MOISTURE_FROM) / (1 - MOISTURE_FROM)) * MOISTURE_MAX;
}

/** Byte de charco (0 = no hay) → nivel 0…PUDDLE_LEVELS; cualquier charco es al menos 1. */
export function puddleLevel(byte: number): number {
  if (byte === 0) return 0;
  return 1 + Math.min(PUDDLE_LEVELS - 1, (byte * PUDDLE_LEVELS) >> 8);
}

/** Ancho en px del charco por nivel: los hondos pasan del tile y se funden con los vecinos en una mancha. */
export function puddleWidth(level: number): number {
  return Math.round(8 + level * 2.5);
}
