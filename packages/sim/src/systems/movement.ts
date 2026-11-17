// Mueve al jugador según su intención saneada y la velocidad de content.
// Toca: fields (chapoteo al entrar en un charco de farm, que oyen los zombies).
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { splashAt } from './puddles';

export function updateMovement(world: World, ctx: TickCtx): void {
  const p = world.player;
  const speed = ctx.content.config.playerSpeed;
  const fromX = Math.floor(p.x);
  const fromY = Math.floor(p.y);
  p.x += p.intentX * speed;
  p.y += p.intentY * speed;
  const tx = Math.floor(p.x);
  const ty = Math.floor(p.y);
  if (tx !== fromX || ty !== fromY) splashAt(world, ctx, tx, ty);
}
