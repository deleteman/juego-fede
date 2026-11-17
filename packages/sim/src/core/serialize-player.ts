// Bloques del jugador en el guardado: posición e intención (v2+) y combate (v14+).
// combat v15: stamina f64 · readyTick u32 · dodgeX f64 · dodgeY f64 · dodgeUntil u32 · invulnUntil u32
// combat v14: stamina f64 · readyTick u32 (carga sin esquive en curso).
import { createPlayer, type Player } from '../world/world';

export const PLAYER_BYTES = 32;
/** Bloque combat actual (v15); va justo antes de las secuencias de rng. */
export const COMBAT_BYTES = 36;
/** Bloque combat de v14, sin el esquive. */
export const COMBAT_V14_BYTES = 12;

export function writePlayer(view: DataView, o: number, p: Player): number {
  view.setFloat64(o, p.x, true);
  view.setFloat64(o + 8, p.y, true);
  view.setFloat64(o + 16, p.intentX, true);
  view.setFloat64(o + 24, p.intentY, true);
  return o + PLAYER_BYTES;
}

export function readPlayer(view: DataView, o: number): Player {
  const p = createPlayer();
  p.x = view.getFloat64(o, true);
  p.y = view.getFloat64(o + 8, true);
  p.intentX = view.getFloat64(o + 16, true);
  p.intentY = view.getFloat64(o + 24, true);
  return p;
}

export function writeCombat(view: DataView, o: number, p: Player): number {
  view.setFloat64(o, p.stamina, true);
  view.setUint32(o + 8, p.readyTick, true);
  view.setFloat64(o + 12, p.dodgeX, true);
  view.setFloat64(o + 20, p.dodgeY, true);
  view.setUint32(o + 28, p.dodgeUntil, true);
  view.setUint32(o + 32, p.invulnUntil, true);
  return o + COMBAT_BYTES;
}

/** Lee el bloque combat de `version` (≥ 14) sobre `p`; devuelve el offset siguiente. */
export function readCombat(view: DataView, o: number, p: Player, version: number): number {
  p.stamina = view.getFloat64(o, true);
  p.readyTick = view.getUint32(o + 8, true);
  if (version < 15) return o + COMBAT_V14_BYTES;
  p.dodgeX = view.getFloat64(o + 12, true);
  p.dodgeY = view.getFloat64(o + 20, true);
  p.dodgeUntil = view.getUint32(o + 28, true);
  p.invulnUntil = view.getUint32(o + 32, true);
  return o + COMBAT_BYTES;
}
