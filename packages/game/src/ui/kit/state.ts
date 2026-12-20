// Estados comunes de los componentes (ADR 0006): normal, pulsado, apagado, elegido y falta. Cada uno se traduce aquí,
// y solo aquí, a colores del tema según la superficie (panel oscuro o papel). Puro: sin Phaser.
import { ALPHA, COLOR, type ColorName } from './theme';

export const UI_STATES = ['normal', 'pressed', 'off', 'chosen', 'short'] as const;
export type UiState = (typeof UI_STATES)[number];

export type Surface = 'dark' | 'paper';
/** El panel: el de siempre, resaltado (elegido), hundido (pulsado) o con el marco de falta. */
export type Rim = 'plain' | 'lit' | 'down' | 'short';
export const RIMS: readonly Rim[] = ['plain', 'lit', 'down', 'short'];

export type StateStyle = {
  readonly rim: Rim;
  /** Tinte del texto principal. */
  readonly text: number;
  /** Tinte de notas y cantidades. */
  readonly note: number;
  readonly alpha: number;
  /** Desplazamiento vertical del contenido (pulsado: se hunde un píxel). */
  readonly dy: number;
};

const ink = (surface: Surface, onDark: ColorName, onPaper: ColorName): number =>
  COLOR[surface === 'dark' ? onDark : onPaper];

function make(surface: Surface, state: UiState): StateStyle {
  const text = ink(surface, 'text', 'ink');
  const note = ink(surface, 'note', 'ink');
  switch (state) {
    case 'normal':
      return { rim: 'plain', text, note, alpha: 1, dy: 0 };
    case 'pressed':
      return { rim: 'down', text, note, alpha: 1, dy: 1 };
    case 'off':
      return { rim: 'plain', text, note, alpha: ALPHA.off, dy: 0 };
    case 'chosen':
      return { rim: 'lit', text, note, alpha: 1, dy: 0 };
    case 'short':
      return {
        rim: 'short',
        text: ink(surface, 'short', 'shortInk'),
        note: ink(surface, 'short', 'shortInk'),
        alpha: 1,
        dy: 0,
      };
  }
}

// Tabla precalculada: pedir un estilo en un frame no crea nada.
const TABLE: Readonly<Record<Surface, Readonly<Record<UiState, StateStyle>>>> = {
  dark: Object.fromEntries(UI_STATES.map((s) => [s, make('dark', s)])) as Record<UiState, StateStyle>,
  paper: Object.fromEntries(UI_STATES.map((s) => [s, make('paper', s)])) as Record<UiState, StateStyle>,
};

export function stateStyle(surface: Surface, state: UiState): StateStyle {
  return TABLE[surface][state];
}
