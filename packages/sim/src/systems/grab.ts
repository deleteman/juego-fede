// Agarrón: un zombie que persigue y llega a `combat.grab.contactTiles` agarra al jugador (salvo invulnerable o
// dormido). Agarrado no anda, ni golpea, ni lanza, ni esquiva; se suelta con `grab.taps` toques rápidos
// (comando `struggle`), que apartan y derriban al zombie: queda listo para rematar. Si no llega a tiempo, el
// zombie muerde: más exposición y la pierna herida. Tras soltarse o morder, el zombie pierde el interés por el
// jugador `grab.calmTicks` (agents.calm): así cada uno agarra una vez y se va o muere, no vuelve en bucle.
// Toca: zombies (derribo y calma), exposure, movement (cojera), rest (curación) y la Crónica.
import type { TickCtx } from '../tick';
import { agentIndex, NO_AGENT } from '../world/agents';
import { NO_EVENT, type Player, type World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { push } from './combat-commands';
import { causeRef } from './zombies';
import { EXPOSURE_SOURCE, raiseExposure } from './exposure';

export const GRAB_EVENTS = {
  /** actors: [tipo de zombie, tile]; cause: lo que le hizo perseguir (vista, ruido), o null. */
  grabbed: 'combat.grabbed',
  /** actors: [toques]; cause: el agarrón. */
  released: 'combat.released',
  /** actors: [tipo de zombie, tile]; cause: el agarrón. */
  bitten: 'combat.bitten',
  /** actors: []; cause: el mordisco. */
  wounded: 'player.wounded',
  /** actors: []; cause: el despertar de la última noche. */
  healed: 'player.healed',
} as const;

export const isGrabbed = (p: Player): boolean => p.grabbedBy !== NO_AGENT;

function letGo(world: World, ctx: TickCtx): void {
  const p = world.player;
  p.grabbedBy = NO_AGENT;
  p.grabTaps = 0;
  p.grabUntil = 0;
  p.grabEvent = NO_EVENT;
  p.invulnUntil = world.tick + ctx.content.combat.grab.releaseInvulnTicks;
}

const causeOf = (p: Player): number | null => (p.grabEvent === NO_EVENT ? null : p.grabEvent);

/** Fila del zombie que persigue (y no está calmado) más cercano dentro del contacto, o −1. Una pasada O(zombies). */
function grabberRow(world: World, reach: number): number {
  const t = world.zombies.agents;
  const p = world.player;
  const reach2 = reach * reach;
  let best = -1;
  let bestD = reach2;
  for (let i = 0; i < t.count; i++) {
    if ((t.state[i] ?? 0) !== ZSTATE.chase || (t.calm[i] ?? 0) > world.tick) continue;
    const dx = (t.x[i] ?? 0) - p.x;
    const dy = (t.y[i] ?? 0) - p.y;
    const d = dx * dx + dy * dy;
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function bite(world: World, ctx: TickCtx, i: number): void {
  const p = world.player;
  const t = world.zombies.agents;
  const g = ctx.content.combat.grab;
  const tile = Math.floor(t.y[i] ?? 0) * ctx.content.terrain.width + Math.floor(t.x[i] ?? 0);
  const id = ctx.emit({ type: GRAB_EVENTS.bitten, actors: [t.kind[i] ?? 0, tile], cause: causeOf(p) });
  raiseExposure(world, ctx, g.biteExposure, EXPOSURE_SOURCE.bite, id);
  if (p.wound === 0) ctx.emit({ type: GRAB_EVENTS.wounded, actors: [], cause: id });
  p.wound = 1;
  p.healNights = 0;
  t.calm[i] = world.tick + g.calmTicks; // saciado: se aparta a merodear
  t.state[i] = ZSTATE.drift;
  letGo(world, ctx);
}

export function updateGrab(world: World, ctx: TickCtx): void {
  const p = world.player;
  const t = world.zombies.agents;
  if (isGrabbed(p)) {
    const i = agentIndex(t, p.grabbedBy);
    if (i < 0)
      letGo(world, ctx); // el zombie ya no existe
    else if (world.tick >= p.grabUntil) bite(world, ctx, i);
    return;
  }
  if (p.sleeping === 1 || world.tick < p.invulnUntil) return;
  const g = ctx.content.combat.grab;
  const i = grabberRow(world, g.contactTiles);
  if (i < 0) return;
  const tile = Math.floor(p.y) * ctx.content.terrain.width + Math.floor(p.x);
  const memC = t.memC[i] ?? 0;
  const id = ctx.emit({ type: GRAB_EVENTS.grabbed, actors: [t.kind[i] ?? 0, tile], cause: memC > 0 ? memC - 1 : null });
  p.grabbedBy = t.indexToId[i] ?? NO_AGENT;
  p.grabTaps = 0;
  p.grabUntil = world.tick + g.biteTicks;
  p.grabEvent = id;
  t.vx[i] = 0;
  t.vy[i] = 0;
  raiseExposure(world, ctx, g.exposure, EXPOSURE_SOURCE.grab, id);
}

/** Comando `struggle`: un toque rápido. Fuera de un agarrón no hace nada (el host los manda en ráfaga). */
export function applyStruggle(world: World, ctx: TickCtx): void {
  const p = world.player;
  if (!isGrabbed(p) || p.sleeping === 1) return;
  p.grabTaps++;
  const g = ctx.content.combat.grab;
  if (p.grabTaps < g.taps) return;
  const id = ctx.emit({ type: GRAB_EVENTS.released, actors: [p.grabTaps], cause: causeOf(p) });
  const t = world.zombies.agents;
  const i = agentIndex(t, p.grabbedBy);
  if (i >= 0) {
    // Lo tira al suelo: el remate y el levantarse apuntan a este forcejeo (como un derribo de combat-commands).
    push(world, ctx, i, g.pushTiles);
    t.state[i] = ZSTATE.down;
    t.hold[i] = world.tick + ctx.content.combat.downTicks;
    t.memC[i] = causeRef(id);
    t.calm[i] = world.tick + g.calmTicks;
    t.vx[i] = 0;
    t.vy[i] = 0;
  }
  letGo(world, ctx);
}

/** Al despertar (rest.ts): una noche más hacia curar la herida. */
export function healOvernight(world: World, ctx: TickCtx, woke: number): void {
  const p = world.player;
  if (p.wound === 0) return;
  p.healNights++;
  if (p.healNights < ctx.content.body.wound.nightsToHeal) return;
  p.wound = 0;
  p.healNights = 0;
  ctx.emit({ type: GRAB_EVENTS.healed, actors: [], cause: woke });
}
