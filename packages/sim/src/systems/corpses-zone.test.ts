// Hecho de 3.2: «zona de matanza sin limpiar se vuelve nodo en dos estaciones»; se pide más: en una semana (medido:
// con blockAt + 1 cadáveres por casilla, a pleno sol, brota hacia el día 5). Contenido real (días de 3.600 ticks),
// solo micelio y cadáveres: el resto del mundo quieto para que nada más empuje la esporulación.
import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { createCtx, tick, type TickCtx } from '../tick';
import { treeLayers } from '../world/trees';
import { createWorld, type World } from '../world/world';
import { applyHit, HIT } from './damage';
import { limeArea, MYCELIUM_EVENTS, NODE_REASON, updateMycelium } from './mycelium';
import { spawnErrante } from './zombies-sense';

const W = CONTENT.terrain.width;
const DAYS = 7;

/** Primer cuadrado 3×3 a pleno sol y sin nada que choque, buscando desde (x0, y0). */
function sunnySquare(world: World, x0: number, y0: number): number[] {
  const l = treeLayers(world.trees, CONTENT);
  for (let y = y0; y < CONTENT.terrain.height - 3; y++) {
    for (let x = x0; x < W - 3; x++) {
      const tiles = [0, 1, 2].flatMap((dy) => [0, 1, 2].map((dx) => (y + dy) * W + x + dx));
      if (tiles.every((t) => l.solid[t] === 0 && l.blocked[t] === 0 && (l.shade[t] ?? 0) === 0)) return tiles;
    }
  }
  throw new Error('no hay casillas a pleno sol');
}

/** Mata `per` errantes en cada casilla de `tiles`; devuelve los ids de las muertes. */
function slaughter(world: World, ctx: TickCtx, tiles: readonly number[], per: number): Set<number> {
  const kills = new Set<number>();
  for (const t of tiles) {
    for (let k = 0; k < per; k++) {
      spawnErrante(world.zombies, (t % W) + 0.5, Math.floor(t / W) + 0.5);
      const id = ctx.emit({ type: 'test.kill', actors: [t], cause: null });
      applyHit(world, ctx, world.zombies.agents.count - 1, HIT.killed, id);
      kills.add(id);
    }
  }
  return kills;
}

/** Corre solo el micelio `DAYS` días (con la zona encalada al empezar si `limed`); devuelve los `mycelium.node` que brotaron en `tiles`. */
function grow(
  per: number,
  limed = false,
): { nodes: { actors: readonly number[]; cause: number | null }[]; kills: Set<number> } {
  const world = createWorld(7, CONTENT);
  const ctx = createCtx(world, CONTENT);
  const tiles = sunnySquare(world, 20, 20);
  const kills = slaughter(world, ctx, tiles, per);
  if (limed) limeArea(world, ctx, tiles[4] ?? 0, 1, ctx.emit({ type: 'test.lime', actors: [], cause: null }));
  const nodes: { actors: readonly number[]; cause: number | null }[] = [];
  for (let t = 0; t < DAYS * CONTENT.config.ticksPerDay; t++) {
    tick(world, ctx, [updateMycelium]);
    for (const e of ctx.events) {
      if (e.type === MYCELIUM_EVENTS.node && tiles.includes(e.actors[0] ?? -1)) nodes.push(e);
    }
  }
  return { nodes, kills };
}

describe('corpses-zone', () => {
  it('una zona de matanza sin limpiar se vuelve nodo en una semana, y la Crónica remonta a una muerte', () => {
    const { nodes, kills } = grow(CONTENT.corpses.blockAt + 1);
    // El primero brota por los cadáveres y apunta a una muerte; los siguientes pueden brotar ya por las esporas
    // que suelta ese primero (sin fields aquí no se las lleva el viento).
    const first = nodes[0];
    expect(first?.actors[1]).toBe(NODE_REASON.corpses);
    expect(kills.has(first?.cause ?? -1)).toBe(true);
  });

  it('la misma matanza encalada a tiempo no brota', () => {
    expect(grow(CONTENT.corpses.blockAt + 1, true).nodes).toHaveLength(0);
  });

  it('una muerte suelta por casilla no basta para que brote', () => {
    expect(grow(1).nodes).toHaveLength(0);
  });
});
