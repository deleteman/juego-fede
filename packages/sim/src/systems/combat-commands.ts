// Comando `attack`: golpe cuerpo a cuerpo con un arma del kit al zombie al alcance más cercano al punto apuntado.
// Contundente aturde y empuja (a un aturdido lo derriba), cortante derriba, y cualquier golpe a un derribado
// lo remata. Cada golpe gasta resistencia, impone el cooldown del arma y suena con su ruido.
// Una pasada O(zombies) por comando, no por tick: la rejilla de vecinos es del tick anterior.
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { removeAgent } from '../world/agents';
import { emitSound } from '../world/fields';
import { apartBySite } from '../world/sites';
import type { World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { COMBAT_EVENTS, COMBAT_REJECT } from './combat';
import { isGrabbed } from './grab';
import { causeRef } from './zombies';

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
  let id: number;
  if (state === ZSTATE.down) {
    const downed = t.memC[i] ?? 0;
    id = ctx.emit({ type: COMBAT_EVENTS.killed, actors, cause: downed > 0 ? downed - 1 : null });
    removeAgent(t, t.indexToId[i] ?? -1);
  } else if (weapon.damage === 'cut' || (weapon.damage === 'blunt' && state === ZSTATE.stunned)) {
    id = ctx.emit({ type: COMBAT_EVENTS.downed, actors, cause: null });
    t.state[i] = ZSTATE.down;
    t.hold[i] = world.tick + c.combat.downTicks;
    t.memC[i] = causeRef(id); // el remate y el levantarse apuntan a este derribo
    t.vx[i] = 0;
    t.vy[i] = 0;
  } else if (weapon.damage === 'none') {
    return; // un arma sin daño no toca (no la hay cuerpo a cuerpo)
  } else {
    id = ctx.emit({ type: COMBAT_EVENTS.stunned, actors, cause: null });
    stun(world, ctx, i);
    push(world, ctx, i, weapon.pushTiles);
  }
  emitSound(world.fields, c.fields.sound, x, y, weapon.noise, id);
}

/** Deja quieto al zombie de la fila `i` los ticks de aturdimiento de content (renueva si ya lo estaba). */
export function stun(world: World, ctx: TickCtx, i: number): void {
  const t = world.zombies.agents;
  t.state[i] = ZSTATE.stunned;
  t.hold[i] = world.tick + ctx.content.combat.stunTicks;
  t.vx[i] = 0;
  t.vy[i] = 0;
}

/** Aparta al zombie de la fila `i` del jugador `tiles` tiles, sin salir del mapa. */
export function push(world: World, ctx: TickCtx, i: number, tiles: number): void {
  if (tiles <= 0) return;
  const t = world.zombies.agents;
  const p = world.player;
  const x = t.x[i] ?? 0;
  const y = t.y[i] ?? 0;
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d === 0) return;
  const { width, height } = ctx.content.terrain;
  t.x[i] = Math.min(width - 0.01, Math.max(0, x + (dx / d) * tiles));
  t.y[i] = Math.min(height - 0.01, Math.max(0, y + (dy / d) * tiles));
}
