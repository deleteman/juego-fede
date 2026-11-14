// Punto de entrada del navegador: arranca la sim en su worker y Phaser con las cuatro escenas.
import * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, type App } from './app';
import { startSim } from './bridge/start';
import { attachRenderProbe, createRenderProbe } from './render/render-probe';
import { BootScene } from './scenes/boot';
import { PreloadScene } from './scenes/preload';
import { UiScene } from './scenes/ui';
import { WorldScene } from './scenes/world';
import { createFrameStats } from './ui/frame-stats';

const seed = Number(new URLSearchParams(location.search).get('seed') ?? 7) >>> 0;

const app: App = {
  client: startSim(seed),
  frameStats: createFrameStats(),
  probe: createRenderProbe(),
  devTools: import.meta.env.DEV,
};

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'game',
  // El canvas vive a la resolución base y se escala con nearest (pixelArt + CSS pixelated).
  width: BASE_WIDTH,
  height: BASE_HEIGHT,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#472d3c',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [new BootScene(), new PreloadScene(), new WorldScene(app), new UiScene(app)],
});

if (app.devTools) {
  game.events.once(Phaser.Core.Events.READY, () => attachRenderProbe(game, app.probe));
}
