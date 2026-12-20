// Tema de la UI (ADR 0006): única fuente de estilo. Ninguna vista escribe un color, un espaciado, un tamaño de texto,
// una profundidad ni una duración: los pide aquí por nombre.
import { UI_FONT } from './font-metrics';

/** Paleta con nombre: números para formas (Phaser `fillStyle`), y su versión CSS para tintes de texto. */
export const COLOR = {
  /** Fondo de panel oscuro (con `alpha.panel`). */
  dark: 0x000000,
  /** Fondo de panel claro, papel viejo. */
  paper: 0xf4ecd8,
  /** Papel hundido (botón pulsado). */
  paperDown: 0xd9ccae,
  /** Papel resaltado (elegido): el amarillo de nota no se ve como marco sobre papel. */
  paperLit: 0xffe39a,
  /** Texto sobre oscuro. */
  text: 0xefe6d8,
  /** Texto sobre papel. */
  ink: 0x4a3220,
  /** Notas, estados, lo que hay que mirar. */
  note: 0xffd25a,
  /** Aviso fuerte (golpe, peligro). */
  warn: 0xd9502b,
  /** Lo que falta (coste que no alcanza), sobre oscuro. */
  short: 0xff7a66,
  /** Lo que falta, sobre papel. */
  shortInk: 0xa32a1a,
  /** El único marco de todo el juego. */
  border: 0x3d2516,
} as const;
export type ColorName = keyof typeof COLOR;

export const ALPHA = { panel: 0.8, off: 0.45 } as const;

/** Espaciados: todo relleno y hueco sale de aquí. */
export const SPACE = { s: 2, m: 4, l: 6 } as const;
export type SpaceName = keyof typeof SPACE;

/** Los dos tamaños de texto: cuerpo y título (la negrita de la misma fuente, a 1×). */
export const TEXT = {
  body: { font: UI_FONT.key, bold: false },
  title: { font: UI_FONT.boldKey, bold: true },
} as const;
export type TextStyleName = keyof typeof TEXT;

/** Tabla única de capas de la escena de UI, de abajo arriba. */
export const LAYER = {
  worldUi: 10,
  hud: 20,
  panel: 30,
  modal: 40,
  toast: 50,
  debug: 60,
} as const;
export type LayerName = keyof typeof LAYER;

/** Catálogo de efectos de UI: duración en ms y curva de Phaser. Pocos: el feedback fuerte va en el mundo. */
export const FX = {
  appear: { ms: 120, ease: 'Quad.easeOut' },
  pulse: { ms: 300, ease: 'Sine.easeInOut' },
  shake: { ms: 160, ease: 'Linear' },
  fade: { ms: 200, ease: 'Quad.easeIn' },
} as const;
export type FxName = keyof typeof FX;

/** Cuánto se queda un aviso en pantalla. */
export const TOAST = { holdMs: 4000 } as const;
