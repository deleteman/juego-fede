// Joystick (mitad izquierda) y swipe de esquiva (mitad derecha) como destinos del enrutador de toques: son la capa
// más baja y solo reciben los dedos que ningún panel quiso. La intención de movimiento vive aquí; la escena la lee.
import type * as Phaser from 'phaser';
import { BASE_WIDTH } from '../app';
import type { TouchTarget } from '../ui/kit/touch-router';
import { swipeDir } from './gestures';
import { STICK_RADIUS, stickVector, type Vec } from './stick';

export type TouchPad = {
  readonly intent: Vec;
  /** Hay un dedo en el joystick. */
  readonly stickActive: boolean;
  readonly stick: TouchTarget;
  readonly swipe: TouchTarget;
  /** Suelta el joystick (al levantar el dedo o al abrirse un menú: con un menú abierto no se camina). */
  release(): void;
};

export function createTouchPad(scene: Phaser.Scene, dodge: (dx: number, dy: number) => void): TouchPad {
  const intent: Vec = { x: 0, y: 0 };
  const origin: Vec = { x: 0, y: 0 };
  const dodgeDir: Vec = { x: 0, y: 0 };
  const swipeStart = { x: 0, y: 0, at: 0 };
  const base = scene.add.circle(0, 0, STICK_RADIUS, 0xffffff, 0.12).setVisible(false);
  const knob = scene.add.circle(0, 0, 9, 0xffffff, 0.35).setVisible(false);
  let stickPointer: number | null = null;
  let swipePointer: number | null = null;

  const release = (): void => {
    stickPointer = null;
    intent.x = 0;
    intent.y = 0;
    base.setVisible(false);
    knob.setVisible(false);
  };

  return {
    intent,
    get stickActive() {
      return stickPointer !== null;
    },
    release,
    swipe: {
      layer: 'stick',
      down(x, y, id) {
        if (x < BASE_WIDTH / 2 || swipePointer !== null) return false;
        swipePointer = id;
        swipeStart.x = x;
        swipeStart.y = y;
        swipeStart.at = performance.now();
        return true;
      },
      up(x, y, id) {
        if (id !== swipePointer) return;
        swipePointer = null;
        if (swipeDir(swipeStart.x, swipeStart.y, x, y, performance.now() - swipeStart.at, dodgeDir)) {
          dodge(dodgeDir.x, dodgeDir.y);
        }
      },
    },
    stick: {
      layer: 'stick',
      down(x, y, id) {
        if (stickPointer !== null || x >= BASE_WIDTH / 2) return false;
        stickPointer = id;
        origin.x = x;
        origin.y = y;
        base.setPosition(x, y).setVisible(true);
        knob.setPosition(x, y).setVisible(true);
        return true;
      },
      move(x, y, id) {
        if (id !== stickPointer) return;
        stickVector(origin.x, origin.y, x, y, intent);
        knob.setPosition(origin.x + intent.x * STICK_RADIUS, origin.y + intent.y * STICK_RADIUS);
      },
      up(_x, _y, id) {
        if (id === stickPointer) release();
      },
    },
  };
}
