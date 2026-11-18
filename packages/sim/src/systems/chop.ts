// Talar: cada hachazo le quita un golpe al árbol (content structure.fell.hits); al último cae y deja leña.
// Toca: trees (blocked, sombra, combustible), storage (la leña en el suelo), fields (el golpe suena y la luz se rehace).
import type { Command } from '../core/commands';
import type { TickCtx } from '../tick';
import { emitSound, markLightDirty } from '../world/fields';
import { clearTree, hitsLeft, treeAt, treeLayers } from '../world/trees';
import type { World } from '../world/world';
import { depositOutput } from './storage-ops';
import { targetTile, TOOL_EVENTS, TOOL_REJECT } from './tool-commands';

export const TREE_EVENTS = {
  /** Hachazo que no lo tumba (actors: [tile de la base, golpes que le quedan]). */
  hit: 'tree.hit',
  /** El último hachazo: el árbol cae (actors: [tile de la base, unidades de leña]). */
  felled: 'tree.felled',
} as const;

export function applyChop(world: World, ctx: TickCtx, cmd: Extract<Command, { type: 'chop' }>): void {
  const i = targetTile(world, ctx, cmd);
  if (i < 0 || world.player.sleeping === 1) return;
  const trees = world.trees;
  const content = ctx.content;
  const fell = treeAt(content, i)?.fell;
  if (fell === undefined || hitsLeft(trees, content, i) === 0) {
    ctx.emit({ type: TOOL_EVENTS.rejected, actors: [TOOL_REJECT.noTree], cause: null });
    return;
  }
  trees.chopped[i] = (trees.chopped[i] ?? 0) + 1;
  const left = hitsLeft(trees, content, i);
  const x = i % trees.width;
  const y = (i - x) / trees.width;
  const type = left > 0 ? TREE_EVENTS.hit : TREE_EVENTS.felled;
  const id = ctx.emit({ type, actors: [i, left > 0 ? left : fell.qty], cause: null });
  // El hachazo suena como el arma (content weapons.axe.noise) donde golpea.
  const noise = content.weapons[cmd.tool]?.noise ?? 0;
  if (noise > 0) emitSound(world.fields, content.fields.sound, x + 0.5, y + 0.5, noise, id);
  if (left > 0) return;
  clearTree(treeLayers(trees, content), content, i);
  markLightDirty(world.fields);
  if (fell.qty > 0) depositOutput(world, ctx, fell.item, fell.qty, i, id, false);
}
