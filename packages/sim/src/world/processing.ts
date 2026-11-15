// Trabajos de procesado en curso, en struct of arrays. Una estación lleva un trabajo a la vez.
export const MAX_JOBS = 32;

export type Processing = {
  /** Trabajos en uso: los válidos son [0, count). */
  count: number;
  /** Índice + 1 en `stationIds`. */
  readonly station: Uint8Array;
  /** Índice + 1 en `recipeIds`. */
  readonly recipe: Uint8Array;
  /** Tick en que termina. */
  readonly doneTick: Uint32Array;
  /** Evento `process.started`: causa de lo que salga. */
  readonly origin: Uint32Array;
  /** Registros por id, solo crecen: cambiar content no rompe un guardado. */
  readonly stationIds: string[];
  readonly recipeIds: string[];
};

export function createProcessing(): Processing {
  return {
    count: 0,
    station: new Uint8Array(MAX_JOBS),
    recipe: new Uint8Array(MAX_JOBS),
    doneTick: new Uint32Array(MAX_JOBS),
    origin: new Uint32Array(MAX_JOBS),
    stationIds: [],
    recipeIds: [],
  };
}

/** Quita el trabajo `i` moviendo el último a su hueco. */
export function removeJob(p: Processing, i: number): void {
  const last = p.count - 1;
  if (i !== last) {
    p.station[i] = p.station[last] ?? 0;
    p.recipe[i] = p.recipe[last] ?? 0;
    p.doneTick[i] = p.doneTick[last] ?? 0;
    p.origin[i] = p.origin[last] ?? 0;
  }
  // El hueco queda a cero: el estado en memoria es el mismo que tras guardar y cargar.
  p.station[last] = 0;
  p.recipe[last] = 0;
  p.doneTick[last] = 0;
  p.origin[last] = 0;
  p.count = last;
}
