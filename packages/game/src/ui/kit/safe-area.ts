// Lee los márgenes seguros del dispositivo (`env(safe-area-inset-*)`, con `viewport-fit=cover` en index.html) y los
// pasa a px base con `insetsToBase`. Se lee al montar la UI y al girar o cambiar de tamaño, nunca por frame.
import { BASE_WIDTH } from '../../app';
import { insetsToBase, NO_INSETS, type Insets } from './zones';

let probe: HTMLDivElement | null = null;

function cssInsets(): Insets {
  if (probe === null) {
    probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
  }
  const s = getComputedStyle(probe);
  return {
    left: parseFloat(s.paddingLeft) || 0,
    right: parseFloat(s.paddingRight) || 0,
    top: parseFloat(s.paddingTop) || 0,
    bottom: parseFloat(s.paddingBottom) || 0,
  };
}

/** Márgenes seguros en px base para el lienzo dado; sin lienzo, ninguno. */
export function readSafeInsets(canvas: HTMLCanvasElement | null): Insets {
  if (canvas === null) return { ...NO_INSETS };
  const r = canvas.getBoundingClientRect();
  return insetsToBase(cssInsets(), r, { width: window.innerWidth, height: window.innerHeight }, BASE_WIDTH);
}
