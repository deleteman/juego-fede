// Comando `throw`: dispara o lanza un arma del kit hacia un punto; cae como mucho a su alcance.
// No golpea aquí: mete un proyectil en vuelo (world/projectiles.ts) que tarda `flightTicks` a alcance máximo,
// proporcionalmente menos más cerca. El ruido y el impacto llegan al caer (projectiles.ts).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { COMBAT_EVENTS, COMBAT_REJECT } from './combat';
import { reject } from './combat-commands';
import { isGrabbed } from './grab';

type Throw = Extract<Command, { type: 'throw' }>;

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
  const air = world.projectiles;
  if (air.count >= air.weapon.length) return reject(ctx, COMBAT_REJECT.notReady);

  // Donde cae: el punto apuntado, recortado al alcance del arma y al mapa.
  let x = cmd.x;
  let y = cmd.y;
  const dx = x - p.x;
  const dy = y - p.y;
  let d = Math.sqrt(dx * dx + dy * dy);
  if (d > weapon.reachTiles) {
    x = p.x + (dx / d) * weapon.reachTiles;
    y = p.y + (dy / d) * weapon.reachTiles;
    d = weapon.reachTiles;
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
  const row = air.count++;
  air.weapon[row] = kind;
  air.fromX[row] = p.x;
  air.fromY[row] = p.y;
  air.toX[row] = x;
  air.toY[row] = y;
  air.launch[row] = world.tick;
  air.land[row] = world.tick + Math.max(1, Math.ceil((weapon.flightTicks * d) / weapon.reachTiles));
  air.cause[row] = id;
}
