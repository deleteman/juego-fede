// Bundle de contenido congelado. Provisional hasta la tarea 0.5 (zod + content:build).
export const CONTENT_VERSION = 1;

export type Content = {
  /** Tiles que avanza el jugador por tick (10 Hz) con el joystick a fondo. */
  readonly playerSpeed: number;
  /** Ticks que dura un día de juego: es la escala de tiempo. */
  readonly ticksPerDay: number;
};

export const CONTENT: Content = Object.freeze({
  playerSpeed: 0.4,
  ticksPerDay: 9000,
});
