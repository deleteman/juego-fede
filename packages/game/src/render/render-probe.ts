// Mide ms de render y draw calls por frame para el overlay de debug. Solo en desarrollo.
import * as Phaser from 'phaser';

export type RenderProbe = { renderMs: number; drawCalls: number };

export function createRenderProbe(): RenderProbe {
  return { renderMs: 0, drawCalls: 0 };
}

type DrawFn = 'drawArrays' | 'drawElements' | 'drawArraysInstanced' | 'drawElementsInstanced';
const DRAW_FNS: readonly DrawFn[] = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'];

export function attachRenderProbe(game: Phaser.Game, probe: RenderProbe): void {
  let t0 = 0;
  let calls = 0;
  const renderer = game.renderer;
  if (renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    // Phaser no expone el contador: se envuelven las llamadas de dibujo del contexto.
    const gl = renderer.gl as unknown as Record<DrawFn, ((...args: unknown[]) => void) | undefined>;
    for (const name of DRAW_FNS) {
      const original = gl[name];
      if (original === undefined) continue;
      const bound = original.bind(gl);
      gl[name] = (...args: unknown[]) => {
        calls++;
        bound(...args);
      };
    }
  }
  game.events.on(Phaser.Core.Events.PRE_RENDER, () => {
    t0 = performance.now();
    calls = 0;
  });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    probe.renderMs = performance.now() - t0;
    probe.drawCalls = calls;
  });
}
