// Zombies en llamas: el que pisa una casilla ardiendo se prende y sigue con lo suyo (no huye: es clima). Mientras
// arde lleva una luz que lo sigue y, en cada paso del fuego, puede prender la casilla que pisa; a los `burnTicks` se
// consume. La lluvia puede apagarlo antes, y entonces sigue en pie.
// Toca: fire (prende lo que pisa), fields (su luz la ven los demás) y la tabla de zombies (se consume).
import type { TickCtx } from '../tick';
import { removeAgent, type AgentTable } from '../world/agents';
import { addLight, removeLight, type Fields } from '../world/fields';
import { NO_EVENT, type World } from '../world/world';
import { treeLayers } from '../world/trees';
import { catchTile } from './fire';
import { fireTables, fuelAt, fuelKindAt } from './fire-tables';

export const BURN_EVENTS = {
  /** actors: [kind, tile]; cause: lo que prendió la casilla que pisó. */
  ignited: 'zombie.ignited',
  /** actors: [kind, tile]; cause: su zombie.ignited. */
  burned: 'zombie.burned',
  /** actors: [kind, tile]; cause: su zombie.ignited. */
  doused: 'zombie.doused',
  /** Un zombie ardiendo abre un incendio nuevo. actors: [tile, fuel]; cause: su zombie.ignited. */
  carried: 'fire.carried',
} as const;

const ROLL = 1 << 16;

type BurnLight = TickCtx['content']['fire']['zombie']['light'];

export function updateZombieBurn(world: World, ctx: TickCtx): void {
  const t = world.zombies.agents;
  if (t.count === 0) return;
  const fire = world.fire;
  const p = ctx.content.fire;
  const zb = p.zombie;
  const tick = world.tick;
  const w = fire.width;
  const h = fire.height;
  const step = tick % p.stepTicks === 0;
  const rain = world.weather.precip === 1;
  const f = world.fields;

  for (let i = 0; i < t.count; i++) {
    const tx = Math.min(w - 1, Math.max(0, Math.floor(t.x[i] ?? 0)));
    const ty = Math.min(h - 1, Math.max(0, Math.floor(t.y[i] ?? 0)));
    const tile = ty * w + tx;
    const burn = t.burn[i] ?? 0;
    if (burn === 0) {
      if (fire.left[tile] === 0) continue;
      const id = ctx.emit({
        type: BURN_EVENTS.ignited,
        actors: [t.kind[i] ?? 0, tile],
        cause: fire.cause[tile] ?? null,
      });
      t.burn[i] = tick + zb.burnTicks;
      t.burnC[i] = id + 1;
      addLight(f, tx + 0.5, ty + 0.5, zb.light.level, zb.light.radius, id);
      continue;
    }
    const cause = (t.burnC[i] ?? 0) - 1;
    if (tick >= burn) {
      ctx.emit({ type: BURN_EVENTS.burned, actors: [t.kind[i] ?? 0, tile], cause });
      removeLight(f, lightOf(f, cause));
      removeAgent(t, t.indexToId[i] ?? -1);
      i--; // el swap-remove trae a esta fila la última, aún sin revisar
      continue;
    }
    follow(f, cause, tx, ty, zb.light);
    if (!step) continue;
    const rng = ctx.rng.for('zombie-burn');
    if (rain && rng.nextInt(ROLL) < zb.rainDouse * ROLL) {
      douse(t, i, f, ctx, tile, cause);
      continue;
    }
    if (fire.left[tile] !== 0 || fire.ash[tile] !== 0 || fire.count >= p.maxBurning) continue;
    const tables = fireTables(ctx.content);
    const cleared = treeLayers(world.trees, ctx.content).cleared;
    if (fuelAt(tables, world.farm, cleared, tile) === 0) continue;
    if (rng.nextInt(ROLL) >= zb.carryChance * ROLL) continue;
    const kind = fuelKindAt(tables, world.farm, cleared, tile);
    let tileCause = cause;
    if (fire.episode === NO_EVENT) {
      // Incendio nuevo: su luz y su final citan este evento, no el del zombie (que ya tiene su propia luz).
      tileCause = ctx.emit({ type: BURN_EVENTS.carried, actors: [tile, kind], cause });
      fire.episode = tileCause;
    }
    catchTile(world, ctx, tile, kind, tileCause);
  }
}

function douse(t: AgentTable, i: number, f: Fields, ctx: TickCtx, tile: number, cause: number): void {
  ctx.emit({ type: BURN_EVENTS.doused, actors: [t.kind[i] ?? 0, tile], cause });
  removeLight(f, lightOf(f, cause));
  t.burn[i] = 0;
  t.burnC[i] = 0;
}

/** Mueve la luz del zombie al centro de su casilla; solo la rehace (y marca la luz) al cambiar de casilla. */
function follow(f: Fields, cause: number, tx: number, ty: number, light: BurnLight): void {
  const row = lightOf(f, cause);
  if (row >= 0 && f.lightX[row] === tx + 0.5 && f.lightY[row] === ty + 0.5) return;
  removeLight(f, row);
  addLight(f, tx + 0.5, ty + 0.5, light.level, light.radius, cause);
}

/** Fila de la luz con esa causa, o −1 (la tabla de luces estaba llena al prenderse). */
function lightOf(f: Fields, cause: number): number {
  for (let k = 0; k < f.lightCount; k++) if (f.lightCause[k] === cause) return k;
  return -1;
}
