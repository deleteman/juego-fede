// Mueve al jugador según su intención saneada y la velocidad de content.
import type { TickCtx } from '../tick';
import type { World } from '../world/world';

export function updateMovement(world: World, ctx: TickCtx): void {
  const p = world.player;
  const speed = ctx.content.config.playerSpeed;
  p.x += p.intentX * speed;
  p.y += p.intentY * speed;
}
