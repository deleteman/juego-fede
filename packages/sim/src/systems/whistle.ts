// Silbar: el jugador emite un pulso en el campo de sonido. Toca: fields (el pulso) y zombies (acuden).
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import type { World } from '../world/world';

export const WHISTLE_EVENTS = { whistled: 'player.whistled' } as const;

export function applyWhistle(world: World, ctx: TickCtx): void {
  const p = world.player;
  if (p.sleeping === 1) return;
  const cause = ctx.emit({ type: WHISTLE_EVENTS.whistled, actors: [], cause: null });
  emitSound(world.fields, ctx.content.fields.sound, p.x, p.y, ctx.content.config.whistleLoudness, cause);
}
