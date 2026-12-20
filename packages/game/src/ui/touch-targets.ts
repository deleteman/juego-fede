// Destinos del enrutador de toques de la escena de UI (ADR 0006), por capas (modal > panel > modo montar > joystick)
// y, dentro de cada una, en este orden. Agarrado, cualquier toque que no sea del botón contextual forcejea.
import { PLAYER_FLAG } from '@barbecho/sim';
import type { App } from '../app';
import type { TouchPad } from '../input/touch-pad';
import type { Actions } from './actions';
import type { BuildButton } from './build-button';
import type { BuildMode } from './build-mode/build-mode';
import type { TouchTarget } from './kit/touch-router';
import type { WeaponChip } from './weapon-chip';
import type { WhistleButton } from './whistle-button';

export type UiTouchDeps = {
  readonly app: App;
  readonly actions: Actions;
  readonly buildButton: BuildButton;
  readonly build: BuildMode;
  readonly whistle: WhistleButton;
  readonly chip: WeaponChip;
  readonly pad: TouchPad;
  /** Overlay de debug y botón de medir (solo devTools): true si el toque era suyo. */
  readonly debugHit: (x: number, y: number) => boolean;
  readonly measureHit: (x: number, y: number) => boolean;
};

export function uiTouchTargets(d: UiTouchDeps): TouchTarget[] {
  const { app, actions, build } = d;
  const grabbed = (): boolean => (app.client.latest().playerFlags & PLAYER_FLAG.grabbed) !== 0;
  return [
    { layer: 'modal', down: d.debugHit },
    { layer: 'modal', down: d.measureHit },
    // Menú de acciones abierto: se queda con todo toque (elegir, cerrar o tocar fuera para cerrar).
    {
      layer: 'modal',
      down: (x, y, id) => actions.blocking && actions.down(x, y, id),
      move: (x, y, id) => actions.move(x, y, id),
      up: (_x, _y, id) => actions.up(id),
    },
    {
      layer: 'panel',
      down: (x, y) => {
        if (!d.buildButton.hit(x, y)) return false;
        build.toggle();
        return true;
      },
    },
    // Con el modo montar abierto el botón contextual no golpea: los toques van a montar o al joystick.
    {
      layer: 'panel',
      down: (x, y, id) => !build.open && actions.down(x, y, id),
      move: (x, y, id) => actions.move(x, y, id),
      up: (_x, _y, id) => actions.up(id),
    },
    {
      layer: 'panel',
      down: () => {
        if (!grabbed()) return false;
        actions.struggle();
        return true;
      },
    },
    { layer: 'panel', down: (x, y) => d.whistle.down(x, y), up: () => d.whistle.up() },
    { layer: 'panel', down: (x, y) => d.chip.down(x, y) },
    {
      layer: 'build',
      down: (x, y, id) => build.down(x, y, id),
      move: (x, y, id) => build.move(x, y, id),
      up: (_x, _y, id) => build.up(id),
    },
    d.pad.swipe,
    d.pad.stick,
  ];
}
