// Efecto de cada comando sobre el World; se llama solo al inicio del tick.
import { applyFarmCommand } from '../systems/farm-commands';
import { applyProcess } from '../systems/processing-commands';
import { applyBuy, applySell } from '../systems/commerce';
import { applyAttack } from '../systems/combat-commands';
import { applyDodge } from '../systems/combat-dodge';
import { applyThrow } from '../systems/combat-throw';
import { applyStruggle } from '../systems/grab';
import { applyChop } from '../systems/chop';
import { applyBuild } from '../systems/build';
import { applyIgnite, applyLime } from '../systems/tool-commands';
import { checkTool } from '../systems/tool-verbs';
import { applySleep } from '../systems/rest';
import { applyMove, applyPickup } from '../systems/storage-commands';
import { applyWhistle } from '../systems/whistle';
import {
  applyTrapPlace,
  applyTrapRearm,
  applyTrapRemove,
  applyTrapTest,
  applyTrapWire,
} from '../systems/trap-commands';
import type { TickCtx } from '../tick';
import type { World } from '../world/world';
import type { Command } from './commands';

export function applyQueued(world: World, command: Command, ctx: TickCtx): void {
  // La herramienta en mano decide el verbo: lo que no admite se rechaza antes de mirar el tile.
  if ('tool' in command && !checkTool(ctx, command.tool, command.type)) return;
  switch (command.type) {
    case 'noop':
      return;
    case 'setMoveIntent': {
      if (world.player.sleeping === 1) return; // dormido no se mueve
      // El input no es de fiar: sin NaN/Infinity y nunca más rápido que el joystick a fondo.
      let dx = Number.isFinite(command.dx) ? command.dx : 0;
      let dy = Number.isFinite(command.dy) ? command.dy : 0;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      world.player.intentX = dx;
      world.player.intentY = dy;
      return;
    }
    case 'till':
    case 'plant':
    case 'water':
    case 'harvest':
      applyFarmCommand(world, ctx, command);
      return;
    case 'move':
      applyMove(world, ctx, command);
      return;
    case 'pickup':
      applyPickup(world, ctx, command);
      return;
    case 'process':
      applyProcess(world, ctx, command);
      return;
    case 'sell':
      applySell(world, ctx, command);
      return;
    case 'sleep':
      applySleep(world, ctx);
      return;
    case 'whistle':
      applyWhistle(world, ctx);
      return;
    case 'buy':
      applyBuy(world, ctx, command);
      return;
    case 'lime':
      applyLime(world, ctx, command);
      return;
    case 'ignite':
      applyIgnite(world, ctx, command);
      return;
    case 'chop':
      applyChop(world, ctx, command);
      return;
    case 'build':
      applyBuild(world, ctx, command);
      return;
    case 'attack':
      applyAttack(world, ctx, command);
      return;
    case 'throw':
      applyThrow(world, ctx, command);
      return;
    case 'dodge':
      applyDodge(world, ctx, command);
      return;
    case 'struggle':
      applyStruggle(world, ctx);
      return;
    case 'trapPlace':
      applyTrapPlace(world, ctx, command);
      return;
    case 'trapWire':
      applyTrapWire(world, ctx, command);
      return;
    case 'trapRemove':
      applyTrapRemove(world, ctx, command);
      return;
    case 'trapRearm':
      applyTrapRearm(world, ctx, command);
      return;
    case 'trapTest':
      applyTrapTest(world, ctx, command);
      return;
  }
}
