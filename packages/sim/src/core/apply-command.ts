// Efecto de cada comando sobre el World; se llama solo al inicio del tick.
import type { World } from '../world/world';
import type { Command } from './commands';

export function applyQueued(world: World, command: Command): void {
  switch (command.type) {
    case 'noop':
      return;
    case 'setMoveIntent': {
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
  }
}
