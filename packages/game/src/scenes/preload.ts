import * as Phaser from 'phaser';
import { SCENES, TILE } from '../app';

export const ASSETS = {
  /** Kenney 1-Bit Pack (CC0), hoja transparente 49×22 sin separación. */
  sheet: 'kenney-1bit',
  map: 'farm',
} as const;

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.preload);
  }

  preload(): void {
    this.load.spritesheet(ASSETS.sheet, 'assets/kenney-1bit/tiles.png', { frameWidth: TILE, frameHeight: TILE });
    this.load.tilemapTiledJSON(ASSETS.map, 'maps/farm.json');
  }

  create(): void {
    this.scene.start(SCENES.world);
    this.scene.launch(SCENES.ui);
  }
}
