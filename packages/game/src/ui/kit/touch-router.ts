// Enrutador de toques (ADR 0006): un solo sitio decide de quién es cada dedo. Al apoyarlo se pregunta a los destinos
// por capas (modal > panel > modo montar > joystick) y, dentro de una capa, en el orden en que se dieron; el primero
// que lo acepta se queda con ese dedo hasta que se levanta, y solo él recibe su movimiento y su final. Puro: sin
// Phaser ni DOM.

export const TOUCH_LAYERS = ['modal', 'panel', 'build', 'stick'] as const;
export type TouchLayer = (typeof TOUCH_LAYERS)[number];

export type TouchTarget = {
  readonly layer: TouchLayer;
  /** Devuelve si se queda con el dedo. Puede actuar ya (abrir, pulsar) al aceptarlo. */
  down(x: number, y: number, id: number): boolean;
  move?(x: number, y: number, id: number): void;
  up?(x: number, y: number, id: number): void;
};

export type TouchRouter = {
  /** Índice (en el orden dado) del destino que se quedó el dedo, o -1 si nadie lo quiso. */
  down(x: number, y: number, id: number): number;
  move(x: number, y: number, id: number): void;
  up(x: number, y: number, id: number): void;
  /** Dueño actual del dedo, o -1. */
  owner(id: number): number;
};

/** Ids de puntero que caben (Phaser numera desde 0 y aquí hay como mucho 3 dedos más el ratón). */
const MAX_POINTERS = 16;

export function createTouchRouter(targets: readonly TouchTarget[]): TouchRouter {
  // Orden de consulta: por capa y, dentro, por posición. Se fija una vez.
  const order = targets
    .map((_, i) => i)
    .sort((a, b) => {
      const la = TOUCH_LAYERS.indexOf((targets[a] as TouchTarget).layer);
      const lb = TOUCH_LAYERS.indexOf((targets[b] as TouchTarget).layer);
      return la - lb || a - b;
    });
  const owners = new Int8Array(MAX_POINTERS).fill(-1);
  const slot = (id: number): number => (id >= 0 && id < MAX_POINTERS ? id : -1);

  return {
    down(x, y, id) {
      const s = slot(id);
      if (s < 0) return -1;
      for (const i of order) {
        if ((targets[i] as TouchTarget).down(x, y, id)) {
          owners[s] = i;
          return i;
        }
      }
      owners[s] = -1;
      return -1;
    },
    move(x, y, id) {
      const s = slot(id);
      const i = s < 0 ? -1 : (owners[s] ?? -1);
      if (i >= 0) targets[i]?.move?.(x, y, id);
    },
    up(x, y, id) {
      const s = slot(id);
      const i = s < 0 ? -1 : (owners[s] ?? -1);
      if (s >= 0) owners[s] = -1;
      if (i >= 0) targets[i]?.up?.(x, y, id);
    },
    owner(id) {
      const s = slot(id);
      return s < 0 ? -1 : (owners[s] ?? -1);
    },
  };
}
