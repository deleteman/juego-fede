// Agregador de métricas de frame para el overlay de debug, sin Phaser ni asignaciones por frame.

export type FrameSummary = { fps: number; frameMs: number; renderMs: number; renderMsMax: number };

export type FrameStats = {
  /** Registra un frame: duración total y tiempo de render, en ms. */
  push(frameMs: number, renderMs: number): void;
  /** Resume desde la última llamada y reinicia la ventana. false si no hubo frames. */
  flush(out: FrameSummary): boolean;
};

export function createFrameSummary(): FrameSummary {
  return { fps: 0, frameMs: 0, renderMs: 0, renderMsMax: 0 };
}

export function createFrameStats(): FrameStats {
  let frames = 0;
  let frameSum = 0;
  let renderSum = 0;
  let renderMax = 0;
  return {
    push(frameMs, renderMs) {
      frames++;
      frameSum += frameMs;
      renderSum += renderMs;
      if (renderMs > renderMax) renderMax = renderMs;
    },
    flush(out) {
      if (frames === 0 || frameSum <= 0) return false;
      out.frameMs = frameSum / frames;
      out.fps = 1000 / out.frameMs;
      out.renderMs = renderSum / frames;
      out.renderMsMax = renderMax;
      frames = 0;
      frameSum = 0;
      renderSum = 0;
      renderMax = 0;
      return true;
    },
  };
}
