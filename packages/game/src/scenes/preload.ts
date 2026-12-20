import farmMapUrl from '@barbecho/content/data/maps/farm.json?url';
import * as Phaser from 'phaser';
import { CONTENT } from '@barbecho/content';
import { SCENES } from '../app';
import { COMBAT_TEXTURES, fxKey } from '../render/fx/combat-fx';
import { HEARTH_TEXTURES } from '../render/fx/hearth-fx';
import { TRAP_TEXTURES } from '../render/fx/trap-fx';
import { TRAP_VIEW_TEXTURES } from '../render/trap-view';
import { buildSheet } from '../render/sheet';
import { loadUiFonts } from '../ui/kit/font-sample';

export const ASSETS = { map: 'farm' } as const;

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.preload);
  }

  preload(): void {
    // Packs de Kenney (CC0) declarados en content/data/config/render.json; se combinan en create().
    for (const [id, pack] of Object.entries(CONTENT.render.packs)) this.load.image(id, `assets/${pack.path}`);
    // Texturas del Kenney Particle Pack (64 px, blancas) que usan los efectos de combate, el hogar y las trampas.
    for (const name of new Set([...COMBAT_TEXTURES, ...HEARTH_TEXTURES, ...TRAP_TEXTURES, ...TRAP_VIEW_TEXTURES]))
      this.load.image(fxKey(name), `assets/kenney-particles/${name}.png`);
    // El mapa vive en content (de él sale el terreno de la sim); Vite lo sirve como asset.
    this.load.tilemapTiledJSON(ASSETS.map, farmMapUrl);
    // Fuente pixel de la UI (ADR 0006), generada por packages/tools/src/gen-ui-font.py.
    loadUiFonts(this.load);
  }

  create(): void {
    buildSheet(this.textures); // packs + sprites propios (render/pixel-art.ts)
    this.scene.start(SCENES.world);
    this.scene.launch(SCENES.ui);
  }
}
