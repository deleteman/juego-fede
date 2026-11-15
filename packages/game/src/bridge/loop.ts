// Paso fijo con acumulador: convierte un reloj real irregular en ticks de duración exacta.

/** Ticks seguidos como máximo por llamada; tras una pausa larga no se recupera a ráfagas. */
const MAX_CATCH_UP = 5;

/**
 * Devuelve `advance(now)`, que llama a `step` tantas veces como ticks completos hayan pasado.
 * `maxCatchUp` se escala con el timescale (a 200× caben 50 ticks por llamada del intervalo).
 */
export function createFixedStep(step: () => void, tickMs: number, maxCatchUp = MAX_CATCH_UP): (now: number) => number {
  let last: number | null = null;
  let acc = 0;
  return (now) => {
    if (last === null) last = now;
    acc += now - last;
    last = now;
    let steps = 0;
    while (acc >= tickMs && steps < maxCatchUp) {
      step();
      acc -= tickMs;
      steps++;
    }
    if (steps === maxCatchUp) acc = 0;
    return steps;
  };
}
