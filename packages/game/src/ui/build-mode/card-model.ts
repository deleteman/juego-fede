// Ficha de una pieza en el modo montar: qué es, qué hace, qué necesita y, si ya está colocada, en qué estado está
// (con o sin corriente, armada o saltada, carga de la batería). Puro: lee content y el snapshot; las reglas de
// qué se prueba o se rearma las exporta la sim (`canTest`, `canRearm`).
import { COMPONENT_INPUTS, type Content, type Translate } from '@barbecho/content';
import { canRearm, canTest, TRAP_FLAG, type SnapshotFrame } from '@barbecho/sim';
import type { NodeAction } from './model';

/** Puerto `power` en el bloque de cables del snapshot (0 in/a, 1 b, 2 power). */
const WIRE_PORT_POWER = 2;

export type Card = { readonly title: string; readonly body: string; readonly lines: readonly string[] };

/** Bits de las acciones que sirven para una pieza colocada, en el orden de NODE_ACTIONS. */
export const ACTION_BIT: Readonly<Record<NodeAction, number>> = { test: 1, rearm: 2, remove: 4 };

/** Acciones que sirven para la pieza `id`: retirar siempre; probar y rearmar según su comportamiento. */
export function actionsFor(content: Content, id: string): number {
  const b = content.components[id]?.behavior ?? '';
  return ACTION_BIT.remove | (canTest(b) ? ACTION_BIT.test : 0) | (canRearm(b) ? ACTION_BIT.rearm : 0);
}

/** ¿Le llega corriente a la fila `row`? Un cable al puerto power desde una batería con carga. */
export function powered(frame: Readonly<SnapshotFrame>, row: number): boolean {
  const t = frame.traps;
  for (let w = 0; w < t.wireCount; w++) {
    if (t.wireTo[w] !== row || t.wirePort[w] !== WIRE_PORT_POWER) continue;
    if ((t.charge[t.wireFrom[w] ?? 0] ?? 0) > 0) return true;
  }
  return false;
}

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Ficha de la pieza `id`; con `row` ≥ 0 (fila del snapshot), también su estado en el mundo. */
export function buildCard(
  content: Content,
  t: Translate,
  id: string,
  frame: Readonly<SnapshotFrame>,
  row: number,
): Card {
  const def = content.components[id];
  if (def === undefined) return { title: '', body: '', lines: [] };
  const lines: string[] = [];
  const inputs = COMPONENT_INPUTS[def.behavior].length;
  const wiring =
    def.behavior === 'battery'
      ? null
      : t(inputs === 0 ? 'ui.build.card.sensor' : inputs === 1 ? 'ui.build.card.in' : 'ui.build.card.ab');
  // Al elegirla, cómo se cablea va primero; colocada, primero su estado y al final cómo se cablea.
  if (wiring !== null && row < 0) lines.push(wiring);
  const electric = 'draw' in def;
  const rope = canRearm(def.behavior);
  if (row < 0) {
    if (electric) lines.push(t('ui.build.card.power'));
    if (rope) lines.push(t('ui.build.card.rope'));
    if (canTest(def.behavior)) lines.push(t('ui.build.card.test'));
  } else {
    const flags = frame.traps.flags[row] ?? 0;
    if (electric) lines.push(t(powered(frame, row) ? 'ui.build.card.powered' : 'ui.build.card.unpowered'));
    if (rope) lines.push(t((flags & TRAP_FLAG.armed) !== 0 ? 'ui.build.card.armed' : 'ui.build.card.sprung'));
    if (def.behavior === 'battery') {
      lines.push(t('ui.build.card.charge', { percent: Math.round(((frame.traps.charge[row] ?? 0) / 255) * 100) }));
    }
  }
  if (wiring !== null && row >= 0) lines.push(wiring);
  const body = t(`component.${id}.desc`, {
    length: content.traps.tripwireLength,
    capacity: def.behavior === 'pit' ? def.capacity : 0,
  });
  return { title: capitalize(t(def.nameKey)), body, lines };
}
