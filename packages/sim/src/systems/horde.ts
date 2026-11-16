// Regla de horda: la horda no es una entidad, es lo que pasa cuando bastantes zombies comparten un estímulo.
// Cada tick agrupa a los que no derivan por la causa de su recuerdo (memC) y, cuando un grupo llega a
// `horde.minAgents`, la Crónica lo cuenta una vez con su causa (el grito, el silbido…) y dónde está.
// No mueve a nadie: solo observa lo que zombies.ts y griton.ts ya hicieron.
// Toca: zombies (lee estados y causas) y la Crónica (`lastHorde` evita repetir el aviso del mismo estímulo).
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { ZSTATE, zombieScratch } from '../world/zombies';

export const HORDE_EVENTS = {
  /** actors: [cuántos, x, y] con el centro en tiles enteros; cause: el estímulo que comparten. */
  formed: 'zombies.horde',
} as const;

export function updateHorde(world: World, ctx: TickCtx): void {
  const z = world.zombies;
  const t = z.agents;
  if (t.count === 0) return;
  const s = zombieScratch(t, ctx.content);
  const cause = s.groupCause;
  const count = s.groupCount;
  const sum = s.groupSum;
  const max = cause.length;
  let groups = 0;
  for (let i = 0; i < t.count; i++) {
    const c = t.memC[i] ?? 0;
    // Solo estímulos que aún no son horda: los ya avisados no hace falta contarlos.
    if (c <= z.lastHorde || t.state[i] === ZSTATE.drift) continue;
    let g = 0;
    while (g < groups && cause[g] !== c) g++;
    if (g === groups) {
      if (groups === max) continue; // más causas vivas que pulsos: la sobrante espera al siguiente tick
      cause[g] = c;
      count[g] = 0;
      sum[g * 2] = 0;
      sum[g * 2 + 1] = 0;
      groups++;
    }
    count[g] = (count[g] ?? 0) + 1;
    sum[g * 2] = (sum[g * 2] ?? 0) + (t.x[i] ?? 0);
    sum[g * 2 + 1] = (sum[g * 2 + 1] ?? 0) + (t.y[i] ?? 0);
  }
  const min = ctx.content.zombies.horde.minAgents;
  // En orden de causa: si dos estímulos cruzan el umbral a la vez, se avisan los dos y lastHorde queda en el mayor.
  let next = z.lastHorde;
  for (let k = 0; k < groups; k++) {
    let g = -1;
    for (let j = 0; j < groups; j++) {
      const c = cause[j] ?? 0;
      if (c > next && (count[j] ?? 0) >= min && (g < 0 || c < (cause[g] ?? 0))) g = j;
    }
    if (g < 0) break;
    const n = count[g] ?? 0;
    const c = cause[g] ?? 0;
    ctx.emit({
      type: HORDE_EVENTS.formed,
      actors: [n, Math.floor((sum[g * 2] ?? 0) / n), Math.floor((sum[g * 2 + 1] ?? 0) / n)],
      cause: c - 1,
    });
    next = c;
  }
  z.lastHorde = next;
}
