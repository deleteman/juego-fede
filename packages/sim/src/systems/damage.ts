// Daño por tipo, común a las armas del jugador y a los actuadores de trampa: el tipo y el estado del zombie
// deciden si queda aturdido, derribado o muerto. Contundente aturde (a un aturdido lo derriba), cortante derriba,
// la caída mata, y cualquier golpe a un derribado lo remata. Quien golpea emite su evento y su ruido.
// Toca: zombies (estado, inmovilización, la fila desaparece al morir), corpses (cada muerte deja uno) y combat.ts
// (que levanta a los inmovilizados).
import type { TickCtx } from '../tick';
import { removeAgent } from '../world/agents';
import type { World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { causeRef } from './zombies';
import { addCorpse } from './corpses';

/** Tipos de daño. `light` y `none` (armas) no hieren: distraen o no tocan. */
export const DAMAGE = { blunt: 0, cut: 1, fall: 2, light: 3, none: 4 } as const;

/** Lo que le pasa al zombie (actors[3] de `trap.hit`). */
export const HIT = { stunned: 0, downed: 1, killed: 2 } as const;
export const HIT_KEYS = ['stunned', 'downed', 'killed'] as const;

/** Código de DAMAGE de un tipo de daño de arma de content. */
export function damageCode(kind: 'blunt' | 'cut' | 'light' | 'none'): number {
  return DAMAGE[kind];
}

/** Qué hace un golpe de tipo `damage` a un zombie en `state`, o −1 si no hiere. */
export function hitOutcome(state: number, damage: number): number {
  if (damage === DAMAGE.none) return -1;
  if (state === ZSTATE.down || damage === DAMAGE.fall) return HIT.killed;
  if (damage === DAMAGE.cut || (damage === DAMAGE.blunt && state === ZSTATE.stunned)) return HIT.downed;
  return HIT.stunned;
}

/** Aplica `outcome` al zombie de la fila `i`; `id` es el evento que lo cuenta (el derribo lo recuerda). */
export function applyHit(world: World, ctx: TickCtx, i: number, outcome: number, id: number): void {
  const t = world.zombies.agents;
  if (outcome === HIT.killed) {
    const w = ctx.content.terrain.width;
    const tile = Math.floor(t.y[i] ?? 0) * w + Math.floor(t.x[i] ?? 0);
    removeAgent(t, t.indexToId[i] ?? -1);
    addCorpse(world, ctx, tile, id); // las muertes por arma y por trampa dejan cadáver; el fuego, no
  } else if (outcome === HIT.downed) {
    t.state[i] = ZSTATE.down;
    t.hold[i] = world.tick + ctx.content.combat.downTicks;
    t.memC[i] = causeRef(id); // el remate y el levantarse apuntan a este derribo
    t.vx[i] = 0;
    t.vy[i] = 0;
  } else {
    stun(world, ctx, i);
  }
}

/** Deja quieto al zombie de la fila `i` los ticks de aturdimiento de content (renueva si ya lo estaba). */
export function stun(world: World, ctx: TickCtx, i: number): void {
  const t = world.zombies.agents;
  t.state[i] = ZSTATE.stunned;
  t.hold[i] = world.tick + ctx.content.combat.stunTicks;
  t.vx[i] = 0;
  t.vy[i] = 0;
}

/** Aparta al zombie de la fila `i` `tiles` tiles en dirección contraria a (fx, fy), sin salir del mapa. */
export function pushFrom(world: World, ctx: TickCtx, i: number, fx: number, fy: number, tiles: number): void {
  if (tiles <= 0) return;
  const t = world.zombies.agents;
  const x = t.x[i] ?? 0;
  const y = t.y[i] ?? 0;
  const dx = x - fx;
  const dy = y - fy;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d === 0) return;
  const { width, height } = ctx.content.terrain;
  t.x[i] = Math.min(width - 0.01, Math.max(0, x + (dx / d) * tiles));
  t.y[i] = Math.min(height - 0.01, Math.max(0, y + (dy / d) * tiles));
}
