import * as Phaser from 'phaser';
import { SCENES } from '../app';

/** Arranque mínimo: aquí irán el desbloqueo de audio y la detección de plataforma. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.boot);
  }

  create(): void {
    this.scene.start(SCENES.preload);
  }
}
