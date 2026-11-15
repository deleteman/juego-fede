// Crónica en texto plano: cada evento traducido con su plantilla y su cadena de causas.
import type { Content, Translate } from '@barbecho/content';
import { CHRONICLE_TEMPLATES, createGameTime, gameTime, type SimEvent } from '@barbecho/sim';

/** Texto de un evento, o null si no tiene plantilla (se muestra su tipo). */
export type Describe = (event: SimEvent) => string | null;

/** Traduce con las plantillas de la sim; los parámetros `{ key }` se traducen a su vez. */
export function createDescriber(t: Translate, content: Content): Describe {
  return (event) => {
    const line = CHRONICLE_TEMPLATES[event.type]?.(event, content);
    if (line === undefined) return null;
    const params: Record<string, string | number> = {};
    for (const [name, value] of Object.entries(line.params))
      params[name] = typeof value === 'object' ? t(value.key) : value;
    return t(line.key, params);
  };
}

/** Cuántos eslabones de causa se muestran antes de cortar con "…". */
export const MAX_CHAIN = 5;

const time = createGameTime();

/** `d3 14:24` a partir del tick. */
export function clock(tick: number, ticksPerDay: number): string {
  gameTime(tick, ticksPerDay, time);
  const minutes = Math.floor(time.dayFraction * 24 * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `d${time.day + 1} ${hh}:${mm}`;
}

/** Una línea por evento: `d1 00:00 #4 texto [actores] ← #3 texto ← #1 texto` (tipo si no hay plantilla). */
export function formatChronicle(
  events: readonly SimEvent[],
  ticksPerDay: number,
  describe: Describe = () => null,
): string[] {
  const label = (e: SimEvent): string => describe(e) ?? e.type;
  const byId = new Map<number, SimEvent>();
  for (const e of events) byId.set(e.id, e);
  return events.map((e) => {
    const chain: string[] = [];
    let cause = e.cause;
    while (cause !== null && chain.length < MAX_CHAIN) {
      const parent = byId.get(cause);
      if (parent === undefined) {
        chain.push(`#${cause} (fuera del volcado)`);
        break;
      }
      chain.push(`#${parent.id} ${label(parent)}`);
      cause = parent.cause;
    }
    if (cause !== null && chain.length === MAX_CHAIN) chain.push('…');
    const text = describe(e);
    const actors = text !== null || e.actors.length === 0 ? '' : ` [${e.actors.join(', ')}]`;
    const why = chain.length === 0 ? '' : ` ← ${chain.join(' ← ')}`;
    return `${clock(e.tick, ticksPerDay)} #${e.id} ${text ?? e.type}${actors}${why}`;
  });
}
