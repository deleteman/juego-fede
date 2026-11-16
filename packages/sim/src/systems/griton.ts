// Gritón: se mueve y percibe con la máquina del Errante (zombies.ts); aquí solo grita.
// Mientras persigue a quien vio, grita cada `cooldownTicks`: un pulso enorme en el campo de sonido cuya causa
// es el propio grito, así que los errantes que acuden y su rebaño comparten estímulo (horde.ts los cuenta).
// Solo la vista lo dispara: un grito no hace gritar a otro Gritón, no hay cascadas.
// Toca: fields (emite sonido), zombies (los errantes lo oyen y lo siguen) y la Crónica.
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import type { World } from '../world/world';
import { ZKIND, ZSTATE } from '../world/zombies';
import { causeRef } from './zombies';

export const GRITON_EVENTS = {
  /** actors: [x, y] en tiles enteros; cause: null (lo provoca la vista). */
  screamed: 'zombies.screamed',
} as const;

export function updateGriton(world: World, ctx: TickCtx): void {
  const t = world.zombies.agents;
  const g = ctx.content.zombies.griton;
  const sound = ctx.content.fields.sound;
  const tick = world.tick;
  for (let i = 0; i < t.count; i++) {
    if (t.kind[i] !== ZKIND.griton || t.state[i] !== ZSTATE.chase) continue;
    // timer = tick + 1 del último grito (0 = nunca ha gritado).
    const last = t.timer[i] ?? 0;
    if (last !== 0 && tick + 1 - last < g.cooldownTicks) continue;
    const x = t.x[i] ?? 0;
    const y = t.y[i] ?? 0;
    const id = ctx.emit({
      type: GRITON_EVENTS.screamed,
      actors: [Math.floor(x), Math.floor(y)],
      cause: null,
    });
    emitSound(world.fields, sound, x, y, g.loudness, id);
    t.timer[i] = tick + 1;
    t.memC[i] = causeRef(id);
  }
}
