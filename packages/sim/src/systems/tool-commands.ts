// Herramientas que se gastan: encender (cerillas) y encalar (cal). Validan alcance y mochila, y emiten.
// Toca: storage (gasta el objeto), fire (prende la casilla), mycelium (la cal mata esporas y nodos), fields (ruido).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { emitSound } from '../world/fields';
import { NO_TILE, unitsOf } from '../world/storage';
import { NO_EVENT, type World } from '../world/world';
import { catchTile, FIRE_EVENTS } from './fire';
import { fireTables, fuelAt, fuelKindAt } from './fire-tables';
import { CLEARED_BY, clearNodeAt, MYCELIUM_EVENTS } from './mycelium';
import { takeUnits } from './storage-ops';
import { storageTables } from './storage-tables';
import { treeLayers } from '../world/trees';

export const TOOL_EVENTS = { rejected: 'tool.rejected' } as const;

/** Motivo de `tool.rejected` (actors[0]). */
export const TOOL_REJECT = {
  outOfBounds: 0,
  outOfReach: 1,
  noItem: 2,
  notFlammable: 3,
  burning: 4,
  /** La herramienta en mano no hace ese verbo (actors: [motivo, verbo en FARM_VERBS, toolCode]). */
  wrongTool: 5,
  /** La herramienta del comando no existe en content. */
  unknownTool: 6,
  /** Con el hacha, donde no hay un árbol en pie. */
  noTree: 7,
  /** Levantar donde no hay ningún solar. */
  noSite: 8,
  /** Levantar un solar que ya está en pie. */
  built: 9,
} as const;

type ToolCommand = Extract<Command, { type: 'ignite' | 'lime' | 'chop' | 'build' }>;

/** Tile del comando si está en el mapa y al alcance; si no, emite el rechazo y devuelve −1. */
export function targetTile(world: World, ctx: TickCtx, cmd: ToolCommand): number {
  const w = world.fire.width;
  const reject = (reason: number): number => {
    ctx.emit({ type: TOOL_EVENTS.rejected, actors: [reason], cause: null });
    return -1;
  };
  if (!Number.isInteger(cmd.x) || !Number.isInteger(cmd.y) || cmd.x < 0 || cmd.y < 0)
    return reject(TOOL_REJECT.outOfBounds);
  if (cmd.x >= w || cmd.y >= world.fire.height) return reject(TOOL_REJECT.outOfBounds);
  const p = world.player;
  if (Math.hypot(p.x - cmd.x - 0.5, p.y - cmd.y - 0.5) > ctx.content.farm.reach) return reject(TOOL_REJECT.outOfReach);
  return cmd.y * w + cmd.x;
}

/** Gasta una unidad de `item` de la mochila; si no hay, emite el rechazo y devuelve false. */
function spend(world: World, ctx: TickCtx, item: string): boolean {
  const carried = storageTables(ctx.content).carried;
  if (unitsOf(world.storage, item, carried, NO_TILE) < 1) {
    ctx.emit({ type: TOOL_EVENTS.rejected, actors: [TOOL_REJECT.noItem], cause: null });
    return false;
  }
  takeUnits(world.storage, item, carried, NO_TILE, 1);
  return true;
}

export function applyIgnite(world: World, ctx: TickCtx, cmd: Extract<Command, { type: 'ignite' }>): void {
  const i = targetTile(world, ctx, cmd);
  if (i < 0 || world.player.sleeping === 1) return;
  const fire = world.fire;
  const reject = (reason: number): void => {
    ctx.emit({ type: TOOL_EVENTS.rejected, actors: [reason], cause: null });
  };
  if (fire.left[i] !== 0) return reject(TOOL_REJECT.burning);
  const t = fireTables(ctx.content);
  if (fire.ash[i] !== 0 || fuelAt(t, world.farm, treeLayers(world.trees, ctx.content).cleared, i) === 0)
    return reject(TOOL_REJECT.notFlammable);
  if (fire.count >= ctx.content.fire.maxBurning) return reject(TOOL_REJECT.burning);
  if (!spend(world, ctx, ctx.content.fire.item)) return;
  const kind = fuelKindAt(t, world.farm, treeLayers(world.trees, ctx.content).cleared, i);
  const id = ctx.emit({ type: FIRE_EVENTS.ignited, actors: [i, kind], cause: null });
  if (fire.episode === NO_EVENT) fire.episode = id;
  const x = i % fire.width;
  emitSound(
    world.fields,
    ctx.content.fields.sound,
    x + 0.5,
    (i - x) / fire.width + 0.5,
    ctx.content.fire.sound.ignite,
    id,
  );
  catchTile(world, ctx, i, kind, id);
}

export function applyLime(world: World, ctx: TickCtx, cmd: Extract<Command, { type: 'lime' }>): void {
  const i = targetTile(world, ctx, cmd);
  if (i < 0 || world.player.sleeping === 1) return;
  const lime = ctx.content.mycelium.lime;
  if (!spend(world, ctx, lime.item)) return;
  const m = world.mycelium;
  const w = m.width;
  const x0 = i % w;
  const y0 = (i - x0) / w;
  const id = ctx.emit({ type: MYCELIUM_EVENTS.limed, actors: [i], cause: null });
  for (let y = Math.max(0, y0 - lime.radius); y <= Math.min(m.height - 1, y0 + lime.radius); y++) {
    for (let x = Math.max(0, x0 - lime.radius); x <= Math.min(w - 1, x0 + lime.radius); x++) {
      const j = y * w + x;
      clearNodeAt(world, ctx, j, CLEARED_BY.lime, id);
      if (m.lime[j] === 0) m.limeCount++;
      m.lime[j] = lime.hours;
    }
  }
}
