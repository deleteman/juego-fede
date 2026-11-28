import { describe, expect, it } from 'vitest';
import { runTicks, TEST_CONTENT, worldWith, type Script } from '../../tests/builders';
import type { Command } from '../core/commands';
import { hashWorld } from '../core/hash';
import { wallsBetweenTiles } from '../core/line-of-sight';
import { deserialize, serialize } from '../core/serialize';
import { createCtx, tick } from '../tick';
import { NO_TILE, unitsOf } from '../world/storage';
import { hitsLeft, treeAt, treeLayers } from '../world/trees';
import { applyCommand, type World } from '../world/world';
import { TREE_EVENTS } from './chop';
import { farmTables, tillableAt } from './farm-tables';
import { fireTables, fuelAt } from './fire-tables';
import { storageTables } from './storage-tables';
import { TOOL_EVENTS, TOOL_REJECT } from './tool-commands';

const C = TEST_CONTENT;
const W = C.terrain.width;
/** Un árbol alto (con copa) con hueco a la izquierda para el jugador y sin otro árbol a menos de 3 tiles. */
const BASE = C.terrain.tree.findIndex((k, i) => {
  if (k === 0 || (treeAt(C, i)?.over ?? 0) < 1 || i % W < 3 || i < 2 * W) return false;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const j = i + dy * W + dx;
      if (j !== i && (C.terrain.tree[j] ?? 0) !== 0) return false;
    }
  return true;
});
const BX = BASE % W;
const BY = Math.floor(BASE / W);
const FELL = treeAt(C, BASE)?.fell ?? { hits: 0, item: '', qty: 0 };
const chop = (tool = 'axe'): Command => ({ type: 'chop', x: BX, y: BY, tool });

/** Aplica `cmds` en ticks sin sistemas, con el jugador junto al árbol; devuelve el mundo y los eventos. */
function chopWith(cmds: readonly Command[], world: World = worldWith({ player: { x: BX - 0.5, y: BY + 0.5 } })) {
  const ctx = createCtx(world, C);
  const events = [];
  for (const cmd of cmds) {
    applyCommand(world, cmd);
    tick(world, ctx, []);
    events.push(...ctx.events);
  }
  return { world, events };
}

/** Golden de determinismo: cambia solo con intención (el commit explica por qué). */
const GOLDEN = 2890280376;

const fellAll = (): Command[] => Array.from({ length: FELL.hits }, () => chop());

describe('chop', () => {
  it('encuentra en el mapa un árbol alto aislado para los tests', () => {
    expect(BASE).toBeGreaterThan(0);
    expect(FELL.hits).toBeGreaterThan(1);
  });

  it('quita un golpe por hachazo y avisa de los que quedan cuando el árbol aguanta', () => {
    const { world, events } = chopWith([chop()]);
    expect(hitsLeft(world.trees, C, BASE)).toBe(FELL.hits - 1);
    expect(events.find((e) => e.type === TREE_EVENTS.hit)?.actors).toEqual([BASE, FELL.hits - 1]);
    expect(treeLayers(world.trees, C).blocked[BASE]).toBe(1);
  });

  it('tumba el árbol al último golpe y deja su leña en el suelo de la base', () => {
    const { world, events } = chopWith(fellAll());
    expect(events.filter((e) => e.type === TREE_EVENTS.hit)).toHaveLength(FELL.hits - 1);
    const felled = events.find((e) => e.type === TREE_EVENTS.felled);
    expect(felled?.actors).toEqual([BASE, FELL.qty]);
    expect(unitsOf(world.storage, FELL.item, storageTables(C).ground, BASE)).toBe(FELL.qty);
    expect(unitsOf(world.storage, FELL.item, storageTables(C).carried, NO_TILE)).toBe(0);
  });

  it('despeja base y copa: ya no bloquea, se labra, arde como su suelo y no da sombra', () => {
    const { world } = chopWith(fellAll());
    const l = treeLayers(world.trees, C);
    const crown = BASE - W;
    expect([l.cleared[BASE], l.cleared[crown], l.blocked[BASE]]).toEqual([1, 1, 0]);
    expect(l.shade[BASE]).toBe(0);
    expect(l.shade[BASE + 1]).toBe(0);
    expect(l.evapFactor[BASE]).toBe(1);
    const ft = farmTables(C);
    expect(tillableAt(ft, l.cleared, BASE)).toBe(ft.soilTillable[BASE] === 1);
    expect(fuelAt(fireTables(C), world.farm, l.cleared, BASE)).toBe(fireTables(C).soilFuel[BASE]);
  });

  it('deja de tapar la línea de visión cuando cae', () => {
    const before = treeLayers(worldWith().trees, C);
    expect(wallsBetweenTiles(before, BX - 1, BY, BX + 1, BY, 4)).toBe(1);
    const { world } = chopWith(fellAll());
    expect(wallsBetweenTiles(treeLayers(world.trees, C), BX - 1, BY, BX + 1, BY, 4)).toBe(0);
  });

  it('rechaza el hachazo donde no hay árbol o el árbol ya cayó', () => {
    const empty = chopWith([{ type: 'chop', x: BX - 1, y: BY, tool: 'axe' }]).events;
    expect(empty.find((e) => e.type === TOOL_EVENTS.rejected)?.actors).toEqual([TOOL_REJECT.noTree]);
    const again = chopWith([...fellAll(), chop()]).events;
    expect(again.filter((e) => e.type === TREE_EVENTS.felled)).toHaveLength(1);
    expect(again.at(-1)?.actors).toEqual([TOOL_REJECT.noTree]);
  });

  it('rechaza talar con la pala o con las manos y no le quita golpes', () => {
    for (const tool of ['shovel', 'hands']) {
      const { world, events } = chopWith([chop(tool)]);
      expect(events[0]?.actors[0], tool).toBe(TOOL_REJECT.wrongTool);
      expect(hitsLeft(world.trees, C, BASE)).toBe(FELL.hits);
    }
  });

  it('rechaza el hachazo cuando el árbol queda fuera de alcance', () => {
    const far = worldWith({ player: { x: BX - 4, y: BY } });
    const { events } = chopWith([chop()], far);
    expect(events[0]?.actors).toEqual([TOOL_REJECT.outOfReach]);
  });

  it('conserva los golpes y el árbol talado cuando se guarda y se carga', () => {
    const { world } = chopWith([...fellAll()]);
    const back = deserialize(serialize(world));
    if (!back.ok) throw new Error(back.reason);
    createCtx(back.world, C);
    expect(back.world.trees.chopped[BASE]).toBe(FELL.hits);
    const l = treeLayers(back.world.trees, C);
    expect([l.cleared[BASE], l.blocked[BASE], l.shade[BASE]]).toEqual([1, 0, 0]);
    expect(hashWorld(back.world)).toBe(hashWorld(world));
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks talando', () => {
    const script: Script = (t) => (t % 50 === 0 ? chop() : null);
    const run = (): number => {
      const world = worldWith({ seed: 7, player: { x: BX - 0.5, y: BY + 0.5 } });
      return hashWorld(runTicks(world, 1000, { script }));
    };
    expect(run()).toBe(run());
    expect(run()).toBe(GOLDEN);
  });
});
