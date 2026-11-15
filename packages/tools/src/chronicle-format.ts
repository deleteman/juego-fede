// Crónica en texto plano: cada evento traducido con su plantilla y su cadena de causas.
import { createGameTime, gameTime, type Describe, type SimEvent } from '@barbecho/sim';

export { createDescriber, type Describe } from '@barbecho/sim';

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
