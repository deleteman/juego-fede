// Punto de entrada del navegador: arranca la sim en su worker y Phaser con las cuatro escenas.
import { CONTENT, createTranslator, resolveLocale } from '@barbecho/content';
import { createDescriber, TRAP_EVENTS } from '@barbecho/sim';
import * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, SCENES, type App } from './app';
import { startSim } from './bridge/start';
import { watchLifecycle } from './platform/lifecycle';
import { platformSaveStore } from './platform/save-native';
import type { SaveFiles } from './platform/save-store';
import { createOrientation, nativeOrientationPort } from './platform/orientation';
import { createCombatQueue } from './render/fx/combat-queue';
import { createTrapQueue } from './render/fx/trap-queue';
import { attachRenderProbe, createRenderProbe } from './render/render-probe';
import { BootScene } from './scenes/boot';
import { PreloadScene } from './scenes/preload';
import { UiScene } from './scenes/ui';
import { WorldScene } from './scenes/world';
import { FIELD_MODE } from './render/fields-read';
import { createFrameStats } from './ui/frame-stats';
import { createFeed } from './ui/feed';
import { createBuildState } from './ui/build-mode/model';
import { createPerfRecorder } from './ui/perf-report';
import { parseBackpack } from './bridge/backpack-param';

const query = new URLSearchParams(location.search);
const seed = Number(query.get('seed') ?? 7) >>> 0;
// En el APK de pruebas `pnpm mobile:apk` lo activa con VITE_DEVTOOLS=1.
const devTools = import.meta.env.DEV || import.meta.env.VITE_DEVTOOLS === '1';
// `?timescale=200` acelera el reloj de la sim (un día en ~3 s); solo con devTools.
const timescale = devTools ? Number(query.get('timescale') ?? 1) || 1 : 1;
// `?zombies=300` cambia los errantes de una partida nueva (medir draw calls); solo con devTools.
const zombieParam = devTools ? query.get('zombies') : null;
const zombies = zombieParam === null ? undefined : Number(zombieParam) || 0;
// `?backpack=firewood:10,potato:3` mete esos objetos en la mochila al arrancar (partida nueva o cargada); solo devTools.
const backpack = parseBackpack(devTools ? query.get('backpack') : null);

// Guardado: se lee antes de arrancar la sim; `?new=1` (solo devTools) empieza de cero sin borrar nada.
const store = platformSaveStore();
const NO_SAVE: SaveFiles = { current: null, backup: null };
const files = devTools && query.has('new') ? NO_SAVE : await store.read().catch(() => NO_SAVE);
const marks = document.body.dataset; // marcas para el smoke (tests/smoke)
const t = createTranslator(CONTENT, resolveLocale(CONTENT, navigator.languages));
const describe = createDescriber(t, CONTENT);
const feed = createFeed();

const combat = createCombatQueue();
const traps = createTrapQueue();
const buildNotice = { text: '', version: 0 };
const client = startSim({
  seed,
  width: CONTENT.terrain.width,
  height: CONTENT.terrain.height,
  timescale,
  ...(zombies === undefined ? {} : { zombies }),
  backpack,
  save: files.current,
  backup: files.backup,
  onLoaded: (source, day) => {
    marks['loaded'] = source;
    marks['loadedDay'] = String(day);
  },
  onEvents: (events) => {
    for (const e of events) {
      combat.push(e);
      traps.push(e);
      const line = describe(e);
      if (line !== null) feed.push(line, performance.now());
      if (line !== null && e.type === TRAP_EVENTS.rejected) {
        buildNotice.text = line;
        buildNotice.version++;
      }
    }
  },
  onSave: (buf, rotate, day) => {
    store.write(buf, rotate).then(
      () => (marks['savedDay'] = String(day)),
      (e: unknown) => (marks['saveError'] = e instanceof Error ? e.message : String(e)),
    );
  },
});

const app: App = {
  client,
  frameStats: createFrameStats(),
  probe: createRenderProbe(),
  perf: createPerfRecorder(),
  orientation: createOrientation(nativeOrientationPort()),
  devTools,
  commit: import.meta.env.VITE_COMMIT ?? 'dev',
  t,
  describe,
  feed,
  target: { x: 0, y: 0, visible: false, agent: false, fx: 0, fy: 1 },
  aim: { x: 0, y: 0, active: false },
  combat,
  traps,
  build: createBuildState(),
  buildNotice,
  fieldsOverlay: { mode: FIELD_MODE.off, max: 0 },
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
  game.events.once(Phaser.Core.Events.READY, () => attachRenderProbe(game, app.probe, SCENES.world, SCENES.ui));
  // Asa para los probes headless (cámara, draw calls); nunca en el APK de producción.
  (globalThis as { __barbecho?: unknown }).__barbecho = { game, app };
}

// Segundo plano: guardar, y pausar sim y render. Al volver, seguir sin recuperar el tiempo pasado.
watchLifecycle({
  onBackground: () => {
    client.requestSave();
    client.pause();
    game.loop.sleep();
  },
  onForeground: () => {
    client.resume();
    game.loop.wake();
  },
});
