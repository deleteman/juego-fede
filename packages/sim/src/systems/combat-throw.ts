// Comando `throw`: dispara o lanza un arma del kit hacia un punto; cae como mucho a su alcance.
// Lo que cae suena allí con el ruido del arma (quien dispara no suena): la piedra del tirachinas distrae
// acierte o no, el petardo es un señuelo que se oye de lejos. Un arma con daño `light` aturde al zombie en
// pie más cercano a donde cae, dentro de `combat.aimTiles`; nunca remata (la munición es infinita).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import type { World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { COMBAT_EVENTS, COMBAT_REJECT } from './combat';
import { reject, stun } from './combat-commands';
import { isGrabbed } from './grab';

type Throw = Extract<Command, { type: 'throw' }>;

/** Fila del zombie en pie más cercano a (x, y) dentro de `radius`, o −1. Una pasada O(zombies) por comando. */
function hitRow(world: World, radius: number, x: number, y: number): number {
  const t = world.zombies.agents;
  let best = -1;
  let bestD = radius * radius;
  for (let i = 0; i < t.count; i++) {
    if ((t.state[i] ?? 0) === ZSTATE.down) continue;
    const dx = (t.x[i] ?? 0) - x;
    const dy = (t.y[i] ?? 0) - y;
    const d = dx * dx + dy * dy;
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function applyThrow(world: World, ctx: TickCtx, cmd: Throw): void {
  const p = world.player;
  if (p.sleeping === 1) return;
  if (isGrabbed(p)) return reject(ctx, COMBAT_REJECT.grabbed);
  const c = ctx.content;
  const weapon = c.weapons[cmd.weapon];
  if (weapon === undefined || !c.combat.kit.includes(cmd.weapon)) return reject(ctx, COMBAT_REJECT.notInKit);
  if (weapon.delivery === 'melee') return reject(ctx, COMBAT_REJECT.notThrowable);
  if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.y)) return reject(ctx, COMBAT_REJECT.noTarget);
  if (world.tick < p.readyTick) return reject(ctx, COMBAT_REJECT.notReady);
  if (p.stamina < weapon.staminaCost) return reject(ctx, COMBAT_REJECT.tired);

  // Donde cae: el punto apuntado, recortado al alcance del arma y al mapa.
  let x = cmd.x;
  let y = cmd.y;
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > weapon.reachTiles) {
    x = p.x + (dx / d) * weapon.reachTiles;
    y = p.y + (dy / d) * weapon.reachTiles;
  }
  const { width, height } = c.terrain;
  x = Math.min(width - 0.01, Math.max(0, x));
  y = Math.min(height - 0.01, Math.max(0, y));

  p.stamina -= weapon.staminaCost;
  p.readyTick = world.tick + weapon.cooldownTicks;
  const kind = c.weaponOrder.indexOf(cmd.weapon);
  const id = ctx.emit({
    type: COMBAT_EVENTS.thrown,
    actors: [kind, Math.floor(y) * width + Math.floor(x)],
    cause: null,
  });
  if (weapon.damage !== 'none') {
    // A distancia todo golpe es leve: aturde, no derriba.
    const i = hitRow(world, c.combat.aimTiles, x, y);
    if (i >= 0) {
      const t = world.zombies.agents;
      const tile = Math.floor(t.y[i] ?? 0) * width + Math.floor(t.x[i] ?? 0);
      ctx.emit({ type: COMBAT_EVENTS.stunned, actors: [kind, t.kind[i] ?? 0, tile], cause: id });
      stun(world, ctx, i);
    }
  }
  emitSound(world.fields, c.fields.sound, x, y, weapon.noise, id);
}
