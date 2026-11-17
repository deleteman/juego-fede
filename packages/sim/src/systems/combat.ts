// Combate: la resistencia del jugador se recupera y los zombies aturdidos o derribados se levantan.
// Los golpes llegan por los comandos `attack` (combat-commands.ts), `throw` (combat-throw.ts, cae en projectiles.ts) y `dodge`
// (combat-dodge.ts); el agarrón, por grab.ts. Toca: zombies (los inmoviliza y los devuelve a investigar donde estaba el jugador),
// fields (cada golpe o cada cosa que cae suena) y la Crónica.
import type { TickCtx } from '../tick';
import { NO_EVENT, type World } from '../world/world';
import { ZSTATE } from '../world/zombies';

export const COMBAT_EVENTS = {
  /** actors: [arma (índice en weaponOrder), tipo de zombie, tile]; cause: null (lo hace el jugador). */
  stunned: 'combat.stunned',
  downed: 'combat.downed',
  /** cause: el derribo previo. */
  killed: 'combat.killed',
  /** actors: [cuántos]; cause: el derribo del último que se levanta. */
  rose: 'combat.rose',
  /** actors: [arma (índice en weaponOrder), tile donde caerá]; cause: null. Causa de la caída. */
  thrown: 'combat.thrown',
  /** actors: [arma (índice en weaponOrder), tile donde cae]; cause: el lanzamiento. Causa del ruido y del impacto. */
  landed: 'combat.landed',
  /** actors: [tile desde el que esquiva]; cause: null. */
  dodged: 'combat.dodged',
  /** actors: [motivo (COMBAT_REJECT)]. */
  rejected: 'combat.rejected',
} as const;

export const COMBAT_REJECT = {
  notInKit: 0,
  notMelee: 1,
  tired: 2,
  notReady: 3,
  noTarget: 4,
  /** `throw` con un arma cuerpo a cuerpo. */
  notThrowable: 5,
  /** `dodge` sin dirección ni joystick. */
  noDirection: 6,
  /** Agarrado por un zombie: solo vale soltarse. */
  grabbed: 7,
} as const;

export function updateCombat(world: World, ctx: TickCtx): void {
  const p = world.player;
  const stamina = ctx.content.combat.stamina;
  if (p.stamina < stamina.max) p.stamina = Math.min(stamina.max, p.stamina + stamina.perTick);

  const t = world.zombies.agents;
  const tick = world.tick;
  let rose = 0;
  let cause = NO_EVENT;
  for (let i = 0; i < t.count; i++) {
    const state = t.state[i] ?? 0;
    if (state < ZSTATE.stunned || (t.hold[i] ?? 0) > tick) continue;
    if (state === ZSTATE.down) {
      rose++;
      const c = t.memC[i] ?? 0;
      if (c > 0) cause = c - 1;
    }
    t.hold[i] = 0;
    if ((t.calm[i] ?? 0) > tick) {
      t.state[i] = ZSTATE.drift; // tras un agarrón ha perdido el interés: se levanta y merodea
      continue;
    }
    // Se levanta sabiendo quién le pegó: va a donde estaba el jugador.
    t.state[i] = ZSTATE.investigate;
    t.memX[i] = p.x;
    t.memY[i] = p.y;
    t.memT[i] = tick;
  }
  if (rose > 0) ctx.emit({ type: COMBAT_EVENTS.rose, actors: [rose], cause: cause === NO_EVENT ? null : cause });
}
