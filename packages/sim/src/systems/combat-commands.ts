// Comando `attack`: golpe cuerpo a cuerpo con un arma del kit al zombie al alcance más cercano al punto apuntado.
// Contundente aturde y empuja (a un aturdido lo derriba), cortante derriba, y cualquier golpe a un derribado
// lo remata. Cada golpe gasta resistencia, impone el cooldown del arma y suena con su ruido.
// Una pasada O(zombies) por comando, no por tick: la rejilla de vecinos es del tick anterior.
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import { apartBySite } from '../world/sites';
import type { World } from '../world/world';
import { COMBAT_EVENTS, COMBAT_REJECT } from './combat';
import { isGrabbed } from './grab';
import { applyHit, damageCode, HIT, hitOutcome, pushFrom } from './damage';

export { stun } from './damage';

type Attack = Extract<Command, { type: 'attack' }>;

export function reject(ctx: TickCtx, reason: number): void {
  ctx.emit({ type: COMBAT_EVENTS.rejected, actors: [reason], cause: null });
}

/** Fila del zombie al alcance del jugador (y de su lado de los muros) más cercano a (ax, ay), o −1. */
function targetRow(world: World, ctx: TickCtx, reach: number, ax: number, ay: number): number {
  const t = world.zombies.agents;
  const p = world.player;
  const reach2 = reach * reach;
  const px = Math.floor(p.x);
  const py = Math.floor(p.y);
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < t.count; i++) {
    const x = t.x[i] ?? 0;
    const y = t.y[i] ?? 0;
    if ((x - p.x) * (x - p.x) + (y - p.y) * (y - p.y) > reach2) continue;
    if (apartBySite(world.sites, ctx.content, px, py, Math.floor(x), Math.floor(y))) continue;
    const d = (x - ax) * (x - ax) + (y - ay) * (y - ay);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function applyAttack(world: World, ctx: TickCtx, cmd: Attack): void {
  const p = world.player;
  if (p.sleeping === 1) return;
  if (isGrabbed(p)) return reject(ctx, COMBAT_REJECT.grabbed);
  const c = ctx.content;
  const weapon = c.weapons[cmd.weapon];
  if (weapon === undefined || !c.combat.kit.includes(cmd.weapon)) return reject(ctx, COMBAT_REJECT.notInKit);
  if (weapon.delivery !== 'melee') return reject(ctx, COMBAT_REJECT.notMelee);
  if (world.tick < p.readyTick) return reject(ctx, COMBAT_REJECT.notReady);
  if (p.stamina < weapon.staminaCost) return reject(ctx, COMBAT_REJECT.tired);
  const ax = Number.isFinite(cmd.x) ? cmd.x : p.x;
  const ay = Number.isFinite(cmd.y) ? cmd.y : p.y;
  const i = targetRow(world, ctx, weapon.reachTiles, ax, ay);
  if (i < 0) return reject(ctx, COMBAT_REJECT.noTarget);

  p.stamina -= weapon.staminaCost;
  p.readyTick = world.tick + weapon.cooldownTicks;
  const t = world.zombies.agents;
  const x = t.x[i] ?? 0;
  const y = t.y[i] ?? 0;
  const state = t.state[i] ?? 0;
  const actors = [c.weaponOrder.indexOf(cmd.weapon), t.kind[i] ?? 0, Math.floor(y) * c.terrain.width + Math.floor(x)];
  const outcome = hitOutcome(state, damageCode(weapon.damage));
  if (outcome < 0) return; // un arma sin daño no toca (no la hay cuerpo a cuerpo)
  let id: number;
  if (outcome === HIT.killed) {
    const downed = t.memC[i] ?? 0;
    id = ctx.emit({ type: COMBAT_EVENTS.killed, actors, cause: downed > 0 ? downed - 1 : null });
  } else {
    const type = outcome === HIT.downed ? COMBAT_EVENTS.downed : COMBAT_EVENTS.stunned;
    id = ctx.emit({ type, actors, cause: null });
  }
  applyHit(world, ctx, i, outcome, id);
  if (outcome === HIT.stunned) push(world, ctx, i, weapon.pushTiles);
  emitSound(world.fields, c.fields.sound, x, y, weapon.noise, id);
}

/** Aparta al zombie de la fila `i` del jugador `tiles` tiles, sin salir del mapa. */
export function push(world: World, ctx: TickCtx, i: number, tiles: number): void {
  pushFrom(world, ctx, i, world.player.x, world.player.y, tiles);
}
