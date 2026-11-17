// Proyectiles: lo disparado o lanzado (combat-throw.ts) cae en su tick. Al caer suena allí con el ruido del
// arma (quien lanza no suena): la piedra distrae acierte o no, el petardo es un señuelo que se oye de lejos.
// Un arma con daño `light` aturde al zombie en pie más cercano a donde cae en ese momento, dentro de
// `combat.aimTiles`: si se ha apartado durante el vuelo, falla. Nunca remata (la munición es infinita).
// Toca: zombies (aturde), fields (ruido) y la Crónica. O(proyectiles × zombies) solo en el tick de caída.
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import { removeProjectile } from '../world/projectiles';
import type { World } from '../world/world';
import { ZSTATE } from '../world/zombies';
import { COMBAT_EVENTS } from './combat';
import { stun } from './combat-commands';

/** Fila del zombie en pie más cercano a (x, y) dentro de `radius`, o −1. */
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

/** Hace caer la fila `row` del proyectil: evento, impacto y ruido. */
function land(world: World, ctx: TickCtx, row: number): void {
  const c = ctx.content;
  const air = world.projectiles;
  const kind = air.weapon[row] ?? 0;
  const weapon = c.weapons[c.weaponOrder[kind] ?? ''];
  const x = air.toX[row] ?? 0;
  const y = air.toY[row] ?? 0;
  const width = c.terrain.width;
  const id = ctx.emit({
    type: COMBAT_EVENTS.landed,
    actors: [kind, Math.floor(y) * width + Math.floor(x)],
    cause: air.cause[row] ?? null,
  });
  if (weapon === undefined) return;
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

export function updateProjectiles(world: World, ctx: TickCtx): void {
  const air = world.projectiles;
  // Hacia atrás: el swap-remove trae la última fila, ya revisada.
  for (let i = air.count - 1; i >= 0; i--) {
    if ((air.land[i] ?? 0) > world.tick) continue;
    land(world, ctx, i);
    removeProjectile(air, i);
  }
}
