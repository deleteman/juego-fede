// Mide ms de render, draw calls y subidas de texturas por frame para el overlay y el informe. Solo en desarrollo.
// Desglose: lo que tarda cada escena entre su PRE_RENDER y su RENDER; el resto del frame (vaciado de lotes, post)
// es total − escenas. Phaser puede vaciar un lote de una escena al empezar la siguiente: el reparto es aproximado.
import * as Phaser from 'phaser';
import type { FrameProbe } from '../ui/perf-report';

export type RenderProbe = FrameProbe;

export function createRenderProbe(): RenderProbe {
  return { renderMs: 0, drawCalls: 0, worldMs: 0, uiMs: 0, uploads: 0 };
}

type GlFn =
  'drawArrays' | 'drawElements' | 'drawArraysInstanced' | 'drawElementsInstanced' | 'texImage2D' | 'texSubImage2D';
const DRAW_FNS: readonly GlFn[] = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'];
const UPLOAD_FNS: readonly GlFn[] = ['texImage2D', 'texSubImage2D'];

/** Envuelve las llamadas del contexto: Phaser no expone los contadores. */
function wrap(gl: Record<GlFn, ((...args: unknown[]) => void) | undefined>, names: readonly GlFn[], count: () => void) {
  for (const name of names) {
    const original = gl[name];
    if (original === undefined) continue;
    const bound = original.bind(gl);
    gl[name] = (...args: unknown[]) => {
      count();
      bound(...args);
    };
  }
}

/** Cronometra una escena entre sus eventos de render; `done` recibe los ms. */
function timeScene(game: Phaser.Game, key: string, done: (ms: number) => void): void {
  const events = game.scene.getScene(key)?.sys.events;
  if (events === undefined) return;
  let t0 = 0;
  events.on(Phaser.Scenes.Events.PRE_RENDER, () => {
    t0 = performance.now();
  });
  events.on(Phaser.Scenes.Events.RENDER, () => done(performance.now() - t0));
}

export function attachRenderProbe(game: Phaser.Game, probe: RenderProbe, worldKey: string, uiKey: string): void {
  let t0 = 0;
  let calls = 0;
  let uploads = 0;
  let world = 0;
  let ui = 0;
  const renderer = game.renderer;
  if (renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    const gl = renderer.gl as unknown as Record<GlFn, ((...args: unknown[]) => void) | undefined>;
    wrap(gl, DRAW_FNS, () => calls++);
    wrap(gl, UPLOAD_FNS, () => uploads++);
  }
  timeScene(game, worldKey, (ms) => (world = ms));
  timeScene(game, uiKey, (ms) => (ui = ms));
  game.events.on(Phaser.Core.Events.PRE_RENDER, () => {
    t0 = performance.now();
    calls = 0;
    uploads = 0;
    world = 0;
    ui = 0;
  });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    probe.renderMs = performance.now() - t0;
    probe.drawCalls = calls;
    probe.uploads = uploads;
    probe.worldMs = world;
    probe.uiMs = ui;
  });
}
