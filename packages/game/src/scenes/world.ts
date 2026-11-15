import { CONTENT } from '@barbecho/content';
import * as Phaser from 'phaser';
import { SCENES, TILE, type App } from '../app';
import { createRenderFrame } from '../bridge/client';
import { ASSETS } from './preload';

/** Frame del personaje placeholder en la hoja de Kenney (fila 0, personajes en crema). */
const PLAYER_FRAME = 25;
/** Capas que tapan al jugador (copas, tejados). */
const DEPTH = { ground: 0, objects: 1, player: 2, occlusion: 3 } as const;

/** Dibuja el mundo a partir del snapshot interpolado. Sin reglas de juego. */
export class WorldScene extends Phaser.Scene {
  private readonly frame = createRenderFrame();
  private player!: Phaser.GameObjects.Sprite;
  private day = -1;

  constructor(private readonly app: App) {
    super(SCENES.world);
  }

  create(): void {
    this.app.orientation.set('landscape');
    const map = this.make.tilemap({ key: ASSETS.map });
    const tileset = map.addTilesetImage('kenney-1bit', ASSETS.sheet);
    if (tileset === null) throw new Error('tileset kenney-1bit no encontrado en el mapa');
    map.createLayer('ground', tileset)?.setDepth(DEPTH.ground);
    map.createLayer('objects', tileset)?.setDepth(DEPTH.objects);
    map.createLayer('occlusion', tileset)?.setDepth(DEPTH.occlusion);

    this.player = this.add.sprite(TILE / 2, TILE / 2, ASSETS.sheet, PLAYER_FRAME).setDepth(DEPTH.player);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.player, true);
  }

  /** Día de juego en `<body data-day>` para el smoke; solo escribe en el DOM cuando cambia. */
  private markDay(tick: number): void {
    const day = Math.floor(tick / CONTENT.config.ticksPerDay);
    if (day === this.day) return;
    this.day = day;
    document.body.dataset['day'] = String(day);
  }

  override update(_time: number, delta: number): void {
    const now = performance.now();
    if (this.app.client.sample(now, this.frame)) {
      // Marca para el smoke (tests/smoke): ms desde la navegación hasta el primer frame con mundo.
      document.body.dataset['firstFrame'] ??= String(Math.round(now));
      this.markDay(this.frame.tick);
      // Posición en tiles → píxeles; el sprite está centrado en su tile.
      this.player.setPosition(this.frame.playerX * TILE + TILE / 2, this.frame.playerY * TILE + TILE / 2);
    }
    this.app.frameStats.push(delta, this.app.probe.renderMs);
    this.app.perf.frame(delta, this.app.probe.renderMs, this.app.probe.drawCalls);
  }
}
