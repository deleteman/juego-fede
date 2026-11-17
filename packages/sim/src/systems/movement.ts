// Mueve al jugador según su intención saneada y la velocidad de content, o con el impulso de un esquive.
// Agarrado no se mueve; con la pierna herida cojea (grab.ts). Toca: fields (chapoteo al entrar en un charco
// de farm, que oyen los zombies).
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { isGrabbed } from './grab';
import { splashAt } from './puddles';

export function updateMovement(world: World, ctx: TickCtx): void {
  const p = world.player;
  if (isGrabbed(p)) return;
  const speed = ctx.content.config.playerSpeed * (p.wound === 1 ? ctx.content.body.wound.limpSpeed : 1);
  const fromX = Math.floor(p.x);
  const fromY = Math.floor(p.y);
  if (world.tick < p.dodgeUntil) {
    // Esquivando: el impulso manda sobre el joystick (combat-dodge.ts).
    p.x += p.dodgeX;
    p.y += p.dodgeY;
  } else {
    p.x += p.intentX * speed;
    p.y += p.intentY * speed;
  }
  const tx = Math.floor(p.x);
  const ty = Math.floor(p.y);
  if (tx !== fromX || ty !== fromY) splashAt(world, ctx, tx, ty);
}
