// Herramientas con verbo: la herramienta en mano (content farm.tools) decide qué labores de granja se pueden hacer.
// Toca: farm (labrar, sembrar, regar, cosechar), storage (recoger), fire y mycelium (prender, encalar).
import { FARM_VERBS, HANDS, type Content, type FarmVerb } from '@barbecho/content';
import type { TickCtx } from '../tick';
import { TOOL_EVENTS, TOOL_REJECT } from './tool-commands';

/** `toolCode` de las manos y de una herramienta que content no conoce (actors[2] de `tool.rejected`). */
export const TOOL_CODE = { hands: -1, unknown: -2 } as const;

const cache = new WeakMap<Content, ReadonlyMap<string, number>>();

/** Bits (1 << índice en FARM_VERBS) de los verbos que admite cada herramienta. */
function masks(content: Content): ReadonlyMap<string, number> {
  const hit = cache.get(content);
  if (hit !== undefined) return hit;
  const m = new Map<string, number>();
  for (const [tool, verbs] of Object.entries(content.farm.tools)) {
    let mask = 0;
    for (const v of verbs) mask |= 1 << FARM_VERBS.indexOf(v);
    m.set(tool, mask);
  }
  cache.set(content, m);
  return m;
}

/** Bits de los verbos de granja que admite `tool`; 0 si no admite ninguno o no existe. */
export function verbMask(content: Content, tool: string): number {
  return masks(content).get(tool) ?? 0;
}

export function verbBit(verb: FarmVerb): number {
  return 1 << FARM_VERBS.indexOf(verb);
}

export function allows(content: Content, tool: string, verb: FarmVerb): boolean {
  return (verbMask(content, tool) & verbBit(verb)) !== 0;
}

/** Índice de `tool` en weaponOrder; las manos y lo desconocido van con TOOL_CODE. */
export function toolCode(content: Content, tool: string): number {
  if (tool === HANDS) return TOOL_CODE.hands;
  const k = content.weaponOrder.indexOf(tool);
  return k < 0 ? TOOL_CODE.unknown : k;
}

/**
 * true si `tool` admite `verb`; si no, emite `tool.rejected` con actors
 * [wrongTool o unknownTool, índice del verbo en FARM_VERBS, toolCode] y devuelve false.
 */
export function checkTool(ctx: TickCtx, tool: string, verb: FarmVerb): boolean {
  if (allows(ctx.content, tool, verb)) return true;
  const code = toolCode(ctx.content, tool);
  const reason = code === TOOL_CODE.unknown ? TOOL_REJECT.unknownTool : TOOL_REJECT.wrongTool;
  ctx.emit({ type: TOOL_EVENTS.rejected, actors: [reason, FARM_VERBS.indexOf(verb), code], cause: null });
  return false;
}
