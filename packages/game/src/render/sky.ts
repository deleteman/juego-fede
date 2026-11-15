// Tinte de día y noche según la hora: una capa de color encima del mundo. Puro: se prueba sin Phaser.

export type Tint = { color: number; alpha: number };

const NIGHT = { color: 0x10123a, alpha: 0.55 };
const GLOW = { color: 0x7a3a1c, alpha: 0.28 };
/** Horas que dura el paso de noche a resplandor y de resplandor a día (y al revés). */
const FADE = 1.5;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix = (a: number, b: number, t: number): number => {
  const ch = (c: number, s: number): number => Math.round(lerp((c >> s) & 0xff, (b >> s) & 0xff, t)) << s;
  return ch(a, 16) | ch(a, 8) | ch(a, 0);
};

/** `hour` en [0, 24); amanecer y atardecer de content. Escribe en `out` (sin reservar). */
export function skyTint(hour: number, dawn: number, dusk: number, out: Tint): Tint {
  const blend = (from: Tint, to: Tint, t: number): Tint => {
    const k = Math.min(1, Math.max(0, t));
    out.color = mix(from.color, to.color, k);
    out.alpha = lerp(from.alpha, to.alpha, k);
    return out;
  };
  const DAY = { color: GLOW.color, alpha: 0 };
  if (hour >= dawn - FADE && hour < dawn) return blend(NIGHT, GLOW, (hour - (dawn - FADE)) / FADE);
  if (hour >= dawn && hour < dawn + FADE) return blend(GLOW, DAY, (hour - dawn) / FADE);
  if (hour >= dawn + FADE && hour < dusk - FADE) return blend(DAY, DAY, 0);
  if (hour >= dusk - FADE && hour < dusk) return blend(DAY, GLOW, (hour - (dusk - FADE)) / FADE);
  if (hour >= dusk && hour < dusk + FADE) return blend(GLOW, NIGHT, (hour - dusk) / FADE);
  return blend(NIGHT, NIGHT, 0);
}
