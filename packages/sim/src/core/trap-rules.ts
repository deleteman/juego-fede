// Reglas de montar trampas que la UI necesita para enseñar lo que la sim aceptará (rejilla de alcance, puertos que
// ofrecer, total del cable trampa). Las usa la propia sim al validar los comandos: una sola fuente.
import { COMPONENT_INPUTS, POWER_PORT, type Component } from '@barbecho/content';

/** De cuerda: disparan una vez y quedan desarmados hasta que alguien los rearma. */
const ROPE: ReadonlySet<string> = new Set(['pressure-plate', 'tripwire', 'pit', 'blade']);
/** Sensores que se prueban a mano de día: la cuerda da su pulso, la fotocélula se tapa `traps.testTicks`. */
const TESTABLE: ReadonlySet<string> = new Set(['pressure-plate', 'tripwire', 'photocell']);

/** ¿Se rearma tras saltar? (comando trapRearm) */
export function canRearm(behavior: string): boolean {
  return ROPE.has(behavior);
}

/** ¿Se prueba a mano de día? (comando trapTest) */
export function canTest(behavior: string): boolean {
  return TESTABLE.has(behavior);
}

const NO_PORTS: readonly string[] = [];
const POWER_ONLY: readonly string[] = [POWER_PORT];

/** ¿Está el centro del tile (x, y) a `reach` tiles del jugador en (px, py)? */
export function inTrapReach(px: number, py: number, x: number, y: number, reach: number): boolean {
  const dx = x + 0.5 - px;
  const dy = y + 0.5 - py;
  return dx * dx + dy * dy <= reach * reach;
}

/** Casillas que ocupa un cable trampa de (x, y) a (x2, y2): lo que se paga por casilla. */
export function tripwireTileCount(x: number, y: number, x2: number, y2: number): number {
  return Math.max(Math.abs(x2 - x), Math.abs(y2 - y)) + 1;
}

/** Puertos de `to` que admiten un cable desde `from`: una batería solo alimenta (power); el resto solo da señal. */
export function wirePorts(from: Component, to: Component): readonly string[] {
  if (from.behavior === 'battery') return 'draw' in to ? POWER_ONLY : NO_PORTS;
  return COMPONENT_INPUTS[to.behavior];
}
