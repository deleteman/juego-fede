// Medida de texto con las métricas enteras de la fuente pixel (sin Phaser): la usan el layout y, más adelante,
// `content:check` para comprobar que cada nombre cabe en su componente.
import { UI_FONT } from './font-metrics';

const FALLBACK = '?';

/** Avance de un carácter; uno que la fuente no tiene se pinta y mide como «?». */
export function advanceOf(ch: string, bold: boolean): number {
  const a = UI_FONT.advance[ch] ?? UI_FONT.advance[FALLBACK] ?? 0;
  return bold ? a + UI_FONT.boldExtra : a;
}

/** Ancho en píxeles de una línea, sin el hueco tras el último glifo. Recorre el string sin crear objetos. */
export function textWidth(s: string, bold = false): number {
  let w = 0;
  for (let i = 0; i < s.length; i++) w += advanceOf(s.charAt(i), bold);
  return w > 0 ? w - UI_FONT.spacing : 0;
}

/** Medidas para el layout: cuerpo y título (negrita), con el alto de línea de la fuente. */
export const BODY = { lineHeight: UI_FONT.lineHeight, width: (s: string): number => textWidth(s, false) } as const;
export const TITLE = { lineHeight: UI_FONT.lineHeight, width: (s: string): number => textWidth(s, true) } as const;

/** Caracteres de `s` que la fuente no tiene (para avisar en content y en tests). */
export function missingGlyphs(s: string): string[] {
  const out: string[] = [];
  for (const ch of s) if (UI_FONT.advance[ch] === undefined && ch !== '\n' && !out.includes(ch)) out.push(ch);
  return out;
}
