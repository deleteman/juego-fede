// Zonas de pantalla (ADR 0006): cada panel pide una zona por nombre, nunca una X/Y. El reparto sale del tamaño base
// y de los márgenes seguros (notch, barra de gestos) ya pasados a píxeles base. Puro: sin DOM ni Phaser.
import { SPACE } from './theme';

export type Rect = { x: number; y: number; w: number; h: number };
export type Insets = { left: number; right: number; top: number; bottom: number };

export const NO_INSETS: Readonly<Insets> = { left: 0, right: 0, top: 0, bottom: 0 };

export const ZONE_NAMES = ['card', 'hud', 'actions', 'stick', 'strip', 'feed', 'modal'] as const;
export type ZoneName = (typeof ZONE_NAMES)[number];
export type Zones = Readonly<Record<ZoneName, Rect>>;

/** Las que no se pisan entre sí; el modal se pone encima de todo a propósito. */
export const TILED_ZONES: readonly ZoneName[] = ['card', 'hud', 'actions', 'stick', 'strip', 'feed'];

/** Columna derecha: botón contextual, silbido, montar. */
const ACTIONS_W = 72;
/** Arriba a la derecha, sobre la columna de acciones: hora y estado. */
const HUD_H = 40;
/** Ficha de pieza o tooltip, arriba a la izquierda. */
const CARD_W = 172;
/** Joystick abajo a la izquierda: se reserva para que ningún panel caiga bajo el pulgar. */
const STICK_W = 120;
const STICK_H = 96;
/** Franja abajo (mochila o piezas): una fila de botones de icono con su marco. */
const STRIP_H = 30;
/** Avisos, sobre la franja. */
const FEED_H = 40;
/** Modal centrado: deja ver el mundo por los bordes. */
const MODAL_W = 300;
const MODAL_H = 200;

/** Reparte la pantalla de `w`×`h` px base con los márgenes seguros dados. Todo en enteros. */
export function computeZones(w: number, h: number, insets: Readonly<Insets> = NO_INSETS): Zones {
  const m = SPACE.m;
  const l = insets.left + m;
  const t = insets.top + m;
  const r = w - insets.right - m;
  const b = h - insets.bottom - m;
  const sw = r - l;
  const sh = b - t;
  const actions = { x: r - ACTIONS_W, y: t + HUD_H + m, w: ACTIONS_W, h: sh - HUD_H - m };
  const hud = { x: r - ACTIONS_W, y: t, w: ACTIONS_W, h: HUD_H };
  const stick = { x: l, y: b - STICK_H, w: STICK_W, h: STICK_H };
  const midX = l + STICK_W + m;
  const midW = actions.x - m - midX;
  const strip = { x: midX, y: b - STRIP_H, w: midW, h: STRIP_H };
  const feed = { x: midX, y: strip.y - m - FEED_H, w: midW, h: FEED_H };
  const card = { x: l, y: t, w: Math.min(CARD_W, actions.x - m - l), h: stick.y - m - t };
  const mw = Math.min(MODAL_W, sw);
  const mh = Math.min(MODAL_H, sh);
  const modal = { x: l + Math.floor((sw - mw) / 2), y: t + Math.floor((sh - mh) / 2), w: mw, h: mh };
  return { card, hud, actions, stick, strip, feed, modal };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * Pasa los márgenes seguros del CSS (px de CSS, `env(safe-area-inset-*)`) a px base: la parte del lienzo que cae
 * bajo el notch, redondeada hacia arriba. Si el escalado FIT ya deja una franja negra más ancha que el notch, 0.
 */
export function insetsToBase(
  css: Readonly<Insets>,
  canvas: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number },
  baseWidth: number,
): Insets {
  const scale = canvas.width / baseWidth;
  if (!(scale > 0)) return { ...NO_INSETS };
  const px = (v: number): number => Math.max(0, Math.ceil(v / scale));
  return {
    left: px(css.left - canvas.left),
    top: px(css.top - canvas.top),
    right: px(canvas.left + canvas.width - (viewport.width - css.right)),
    bottom: px(canvas.top + canvas.height - (viewport.height - css.bottom)),
  };
}
