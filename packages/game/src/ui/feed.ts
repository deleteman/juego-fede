// Últimas líneas de la Crónica para el HUD (eventos traducidos). Pocas por día: un array pequeño basta.

export type Feed = {
  push(line: string, now: number): void;
  /** Última línea y cuándo llegó; `version` sube con cada línea nueva. */
  readonly last: { line: string; at: number; version: number };
};

export function createFeed(): Feed {
  const last = { line: '', at: 0, version: 0 };
  return {
    last,
    push(line, now) {
      last.line = line;
      last.at = now;
      last.version++;
    },
  };
}
