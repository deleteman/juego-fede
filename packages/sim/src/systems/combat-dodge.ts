// Comando `dodge`: impulso corto en una dirección con invulnerabilidad breve. Gasta resistencia y, tras
// acabar, espera su cooldown. El impulso lo aplica movement.ts mientras dure; la invulnerabilidad la
// consulta el agarrón (grab.ts).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import { COMBAT_EVENTS, COMBAT_REJECT } from './combat';
import { reject } from './combat-commands';
import { isGrabbed } from './grab';

type Dodge = Extract<Command, { type: 'dodge' }>;

export function applyDodge(world: World, ctx: TickCtx, cmd: Dodge): void {
  const p = world.player;
  if (p.sleeping === 1) return;
  if (isGrabbed(p)) return reject(ctx, COMBAT_REJECT.grabbed);
  const dodge = ctx.content.combat.dodge;
  let dx = Number.isFinite(cmd.dx) ? cmd.dx : 0;
  let dy = Number.isFinite(cmd.dy) ? cmd.dy : 0;
  if (dx === 0 && dy === 0) {
    dx = p.intentX;
    dy = p.intentY;
  }
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d === 0) return reject(ctx, COMBAT_REJECT.noDirection);
  if (p.dodgeUntil > 0 && world.tick < p.dodgeUntil + dodge.cooldownTicks) {
    return reject(ctx, COMBAT_REJECT.notReady);
  }
  if (p.stamina < dodge.staminaCost) return reject(ctx, COMBAT_REJECT.tired);

  p.stamina -= dodge.staminaCost;
  const speed = dodge.tiles / dodge.ticks;
  p.dodgeX = (dx / d) * speed;
  p.dodgeY = (dy / d) * speed;
  p.dodgeUntil = world.tick + dodge.ticks;
  p.invulnUntil = world.tick + dodge.invulnTicks;
  const width = ctx.content.terrain.width;
  ctx.emit({ type: COMBAT_EVENTS.dodged, actors: [Math.floor(p.y) * width + Math.floor(p.x)], cause: null });
}
